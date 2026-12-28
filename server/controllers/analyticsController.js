import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { Order } from '../models/Order.js';
import { PaymentSession } from '../models/PaymentSession.js';
import { Product } from '../models/Product.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { User } from '../models/User.js';

function toDayKey(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toMonthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function estimateUnitMargin(prod, soldPrice) {
  if (!prod) return soldPrice * 0.2;
  if (prod.basePrice !== null && prod.basePrice !== undefined && Number(prod.basePrice) >= 0) {
    const gstPct = Math.max(0, Number(prod.gstPercent) || 0);
    const exGstRevenue = soldPrice / (1 + gstPct / 100);
    return Math.max(0, exGstRevenue - Number(prod.basePrice));
  }
  const marginPct = Math.max(0, Number(prod.marginPercent) || 20);
  return Math.max(0, soldPrice * (marginPct / (100 + marginPct)));
}

function calcDeltaPct(curr, prev) {
  if (!prev) return curr > 0 ? 100 : 0;
  return Number((((curr - prev) / prev) * 100).toFixed(1));
}

export async function getAnalyticsAdmin(req, res, next) {
  try {
    const rawDate = String(req.query?.date || '').trim();
    const targetDayKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : toDayKey(new Date());
    const range = ['7d', '30d', '90d', 'all'].includes(req.query?.range) ? req.query.range : '30d';

    const [orders, products, users, subscribers, settings, activeSessionsCount] = await Promise.all([
      Order.find({}).sort({ createdAt: 1 }),
      Product.find({}),
      User.find({ role: 'user' }, '_id createdAt name email'),
      NewsletterSubscriber.countDocuments({ isActive: true }),
      StoreSettings.findOne({ singletonKey: 'default' }),
      PaymentSession.countDocuments({
        status: 'awaiting_payment',
        expiresAt: { $gt: new Date() },
      }),
    ]);

    const prodMap = new Map(products.map((p) => [p._id.toString(), p]));

    // --- 1. Day Analysis (selected date) ---
    const hourlySeries = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}h`,
      orders: 0,
      revenue: 0,
    }));

    let dayRevenue = 0;
    let dayGrossRevenue = 0;
    let dayProfit = 0;
    let dayOrders = 0;
    let dayUnits = 0;
    let dayPaidOrders = 0;
    let dayPendingOrders = 0;
    let dayCancelledOrders = 0;
    let dayCodOrders = 0;
    let dayUpiOrders = 0;
    let dayCodRevenue = 0;
    let dayUpiRevenue = 0;

    for (const ord of orders) {
      if (toDayKey(ord.createdAt) !== targetDayKey) continue;
      dayOrders += 1;
      dayGrossRevenue += Number(ord.totalAmount || 0);
      const hr = new Date(ord.createdAt).getHours();

      if (ord.status === 'Cancelled') {
        dayCancelledOrders += 1;
        continue;
      }

      const amt = Number(ord.totalAmount || 0);
      dayRevenue += amt;
      hourlySeries[hr].orders += 1;
      hourlySeries[hr].revenue = Number((hourlySeries[hr].revenue + amt).toFixed(2));

      if (ord.paymentStatus === 'paid') dayPaidOrders += 1;
      if (['Pending', 'Confirmed', 'Processing'].includes(ord.status)) dayPendingOrders += 1;

      if (ord.paymentMethod === 'upi') {
        dayUpiOrders += 1;
        dayUpiRevenue += amt;
      } else {
        dayCodOrders += 1;
        dayCodRevenue += amt;
      }

      for (const item of ord.items || []) {
        const qty = Number(item.quantity || 0);
        dayUnits += qty;
        dayProfit +=
          estimateUnitMargin(prodMap.get(item.product?.toString()), Number(item.price || 0)) * qty;
      }
      for (const b of ord.bundles || []) {
        const bQty = Number(b.quantity || 1);
        for (const bp of b.products || []) {
          dayUnits += bQty;
          dayProfit +=
            estimateUnitMargin(prodMap.get(bp.product?.toString()), Number(bp.price || 0)) * bQty;
        }
      }
    }

    const dayActiveOrders = dayOrders - dayCancelledOrders;
    const daySummary = {
      date: targetDayKey,
      revenue: Number(dayRevenue.toFixed(2)),
      grossRevenue: Number(dayGrossRevenue.toFixed(2)),
      estimatedProfit: Number(dayProfit.toFixed(2)),
      ordersCount: dayOrders,
      activeOrders: dayActiveOrders,
      unitsSold: dayUnits,
      aov: dayActiveOrders > 0 ? Number((dayRevenue / dayActiveOrders).toFixed(2)) : 0,
      paidOrders: dayPaidOrders,
      pendingOrders: dayPendingOrders,
      cancelledOrders: dayCancelledOrders,
      codOrders: dayCodOrders,
      upiOrders: dayUpiOrders,
      codRevenue: Number(dayCodRevenue.toFixed(2)),
      upiRevenue: Number(dayUpiRevenue.toFixed(2)),
    };

    // --- 2. Full Store Analysis (selected range + prior comparison period) ---
    const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : null;
    const cutoff = rangeDays ? new Date(Date.now() - (rangeDays - 1) * 86400000) : null;
    if (cutoff) cutoff.setHours(0, 0, 0, 0);

    const prevCutoff = rangeDays ? new Date(cutoff.getTime() - rangeDays * 86400000) : null;
    const rangeOrders = cutoff ? orders.filter((o) => new Date(o.createdAt) >= cutoff) : orders;
    const prevOrders = prevCutoff
      ? orders.filter((o) => {
          const dt = new Date(o.createdAt);
          return dt >= prevCutoff && dt < cutoff;
        })
      : [];

    let prevRevenue = 0;
    let prevProfit = 0;
    let prevActiveOrders = 0;
    const prevBuyers = new Set();
    for (const ord of prevOrders) {
      if (ord.status === 'Cancelled') continue;
      prevActiveOrders += 1;
      prevRevenue += Number(ord.totalAmount || 0);
      if (ord.user) prevBuyers.add(ord.user.toString());
      for (const item of ord.items || []) {
        prevProfit +=
          estimateUnitMargin(prodMap.get(item.product?.toString()), Number(item.price || 0)) *
          Number(item.quantity || 0);
      }
    }

    let grossRevenue = 0;
    let netRevenue = 0;
    let estimatedProfit = 0;
    let totalCostEstimate = 0;
    let totalDiscounts = 0;
    let totalShipping = 0;
    let collectedRevenue = 0;
    let pendingUpiRevenue = 0;
    let totalUnitsSold = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let codCount = 0;
    let codRevenue = 0;
    let upiCount = 0;
    let upiRevenue = 0;

    const statusBreakdown = {
      Pending: 0,
      Confirmed: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    const dailyMap = new Map();
    const categoryMap = new Map();
    const productStatsMap = new Map();
    const productDailyUnits = new Map(); // dateKey -> { pid: qty }
    const buyerOrderCounts = new Map();
    const geoCityMap = new Map();

    if (rangeDays) {
      for (let i = rangeDays - 1; i >= 0; i -= 1) {
        const d = new Date(Date.now() - i * 86400000);
        const key = toDayKey(d);
        dailyMap.set(key, {
          date: key,
          label: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          orders: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
          buyersSet: new Set(),
        });
      }
    }

    for (const ord of rangeOrders) {
      grossRevenue += Number(ord.totalAmount || 0);
      if (statusBreakdown[ord.status] !== undefined) {
        statusBreakdown[ord.status] += 1;
      }
      if (ord.status === 'Cancelled') {
        cancelledOrders += 1;
        continue;
      }
      if (ord.status === 'Delivered') {
        deliveredOrders += 1;
      }

      const amt = Number(ord.totalAmount || 0);
      const disc = Number(ord.bundleDiscount || 0);
      const ship = Number(ord.shippingFee || 0);
      netRevenue += amt;
      totalDiscounts += disc;
      totalShipping += ship;

      if (ord.paymentStatus === 'paid') collectedRevenue += amt;
      if (
        ord.paymentMethod === 'upi' &&
        ['pending', 'verification_pending'].includes(ord.paymentStatus)
      ) {
        pendingUpiRevenue += amt;
      }

      if (ord.paymentMethod === 'upi') {
        upiCount += 1;
        upiRevenue += amt;
      } else {
        codCount += 1;
        codRevenue += amt;
      }

      const uid = ord.user?.toString();
      if (uid) buyerOrderCounts.set(uid, (buyerOrderCounts.get(uid) || 0) + 1);

      const city = String(ord.shippingAddress?.city || '').trim();
      const state = String(ord.shippingAddress?.state || '').trim();
      if (city) {
        const geoKey = `${city.toLowerCase()}::${state.toLowerCase()}`;
        const prevGeo = geoCityMap.get(geoKey) || { city, state, orders: 0, revenue: 0 };
        prevGeo.orders += 1;
        prevGeo.revenue = Number((prevGeo.revenue + amt).toFixed(2));
        geoCityMap.set(geoKey, prevGeo);
      }

      const dKey = toDayKey(ord.createdAt);
      if (!dailyMap.has(dKey)) {
        dailyMap.set(dKey, {
          date: dKey,
          label: new Date(ord.createdAt).toLocaleDateString('en-IN', {
            month: 'short',
            day: 'numeric',
          }),
          orders: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
          buyersSet: new Set(),
        });
      }
      const dBucket = dailyMap.get(dKey);
      dBucket.orders += 1;
      dBucket.revenue = Number((dBucket.revenue + amt).toFixed(2));
      if (uid) dBucket.buyersSet.add(uid);

      let orderProfit = 0;
      let orderCost = 0;

      const recordItemStat = (pid, name, unitPrice, qty, variantText = '') => {
        totalUnitsSold += qty;
        const prod = prodMap.get(pid);
        const lineRev = unitPrice * qty;
        const unitMargin = estimateUnitMargin(prod, unitPrice);
        const lineProfit = unitMargin * qty;
        const lineCost = Math.max(0, lineRev - lineProfit);
        orderProfit += lineProfit;
        orderCost += lineCost;

        const cat = prod?.category || 'Uncategorized';
        const prevCat = categoryMap.get(cat) || { category: cat, revenue: 0, units: 0 };
        prevCat.revenue = Number((prevCat.revenue + lineRev).toFixed(2));
        prevCat.units += qty;
        categoryMap.set(cat, prevCat);

        const pKey = pid || name;
        const prevProd = productStatsMap.get(pKey) || {
          productId: pKey,
          name: prod?.name || name,
          category: cat,
          imageUrl: prod?.imageUrl || '',
          model3dUrl: prod?.model3dUrl || '',
          accentColor: prod?.accentColor || '#B91C1C',
          price: prod?.price ?? unitPrice,
          stock: prod?.stock ?? 0,
          lowStockThreshold: prod?.lowStockThreshold ?? 5,
          ratingAverage: prod?.ratingAverage ?? 0,
          ratingCount: prod?.ratingCount ?? 0,
          unitsSold: 0,
          revenue: 0,
          topVariants: {},
        };
        prevProd.unitsSold += qty;
        prevProd.revenue = Number((prevProd.revenue + lineRev).toFixed(2));
        if (variantText) {
          prevProd.topVariants[variantText] = (prevProd.topVariants[variantText] || 0) + qty;
        }
        productStatsMap.set(pKey, prevProd);

        if (!productDailyUnits.has(dKey)) productDailyUnits.set(dKey, {});
        const pDay = productDailyUnits.get(dKey);
        pDay[pKey] = (pDay[pKey] || 0) + qty;
      };

      for (const item of ord.items || []) {
        const varText = [item.selectedSize, item.selectedColor].filter(Boolean).join('/');
        recordItemStat(
          item.product?.toString(),
          item.name,
          Number(item.price || 0),
          Number(item.quantity || 0),
          varText
        );
      }

      for (const b of ord.bundles || []) {
        const bQty = Number(b.quantity || 1);
        for (const bp of b.products || []) {
          recordItemStat(bp.product?.toString(), bp.name, Number(bp.price || 0), bQty);
        }
      }

      estimatedProfit += orderProfit;
      totalCostEstimate += orderCost;
      dBucket.profit = Number((dBucket.profit + orderProfit).toFixed(2));
      dBucket.cost = Number((dBucket.cost + orderCost).toFixed(2));
    }

    const totalOrders = rangeOrders.length;
    const activeOrders = totalOrders - cancelledOrders;
    const buyingCustomers = buyerOrderCounts.size;
    const repeatBuyers = [...buyerOrderCounts.values()].filter((c) => c >= 2).length;

    const fullSummary = {
      range,
      currencySymbol: settings?.currencySymbol || '₹',
      grossRevenue: Number(grossRevenue.toFixed(2)),
      netRevenue: Number(netRevenue.toFixed(2)),
      estimatedProfit: Number(estimatedProfit.toFixed(2)),
      estimatedCost: Number(totalCostEstimate.toFixed(2)),
      collectedRevenue: Number(collectedRevenue.toFixed(2)),
      pendingUpiRevenue: Number(pendingUpiRevenue.toFixed(2)),
      totalOrders,
      activeOrders,
      deliveredOrders,
      cancelledOrders,
      totalUnitsSold,
      fulfillmentRate:
        activeOrders > 0 ? Number(((deliveredOrders / activeOrders) * 100).toFixed(1)) : 0,
      cancellationRate:
        totalOrders > 0 ? Number(((cancelledOrders / totalOrders) * 100).toFixed(1)) : 0,
      aov: activeOrders > 0 ? Number((netRevenue / activeOrders).toFixed(2)) : 0,
      totalCustomers: users.length,
      buyingCustomers,
      repeatBuyers,
      repeatRate:
        buyingCustomers > 0 ? Number(((repeatBuyers / buyingCustomers) * 100).toFixed(1)) : 0,
      totalSubscribers: subscribers,
      activePaymentSessions: activeSessionsCount,
      lowStockCount: products.filter((p) => (p.stock || 0) <= (p.lowStockThreshold ?? 5)).length,
      outOfStockCount: products.filter((p) => (p.stock || 0) <= 0).length,
      periodDeltas: {
        revenuePct: calcDeltaPct(netRevenue, prevRevenue),
        customersPct: calcDeltaPct(buyingCustomers, prevBuyers.size),
        ordersPct: calcDeltaPct(activeOrders, prevActiveOrders),
        profitPct: calcDeltaPct(estimatedProfit, prevProfit),
      },
    };

    const dailySeries = [...dailyMap.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ buyersSet, ...rest }) => ({
        ...rest,
        customers: buyersSet.size,
      }));

    const categoryBreakdown = [...categoryMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .map((c) => ({
        ...c,
        sharePct: netRevenue > 0 ? Number(((c.revenue / netRevenue) * 100).toFixed(1)) : 0,
      }));

    const geoBreakdown = [...geoCityMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8)
      .map((g) => ({
        ...g,
        sharePct: netRevenue > 0 ? Number(((g.revenue / netRevenue) * 100).toFixed(1)) : 0,
      }));

    const topProducts = [...productStatsMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8)
      .map((p) => ({
        ...p,
        sparkline: dailySeries.slice(-10).map((d) => productDailyUnits.get(d.date)?.[p.productId] || 0),
        topVariants: Object.entries(p.topVariants)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([label, qty]) => `${label} (${qty})`),
      }));

    // Customer Signups & Cohort Retention from real Users + Orders
    const signupBuckets = dailySeries.slice(-12).map((d) => ({
      date: d.date,
      label: d.label,
      signups: users.filter((u) => toDayKey(u.createdAt) === d.date).length,
      buyers: d.customers,
    }));

    const monthSignups = new Map();
    for (const u of users) {
      const mKey = toMonthKey(u.createdAt);
      if (!monthSignups.has(mKey)) monthSignups.set(mKey, new Set());
      monthSignups.get(mKey).add(u._id.toString());
    }
    const cohortRetention = [...monthSignups.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 5)
      .map(([monthKey, uidSet]) => {
        const totalInCohort = uidSet.size;
        const mOrders = orders.filter((o) => o.status !== 'Cancelled' && uidSet.has(o.user?.toString()));
        const m0Buyers = new Set(mOrders.map((o) => o.user.toString())).size;
        const repeatInCohort = [...uidSet].filter(
          (id) => mOrders.filter((o) => o.user?.toString() === id).length >= 2
        ).length;
        return {
          month: monthKey,
          users: totalInCohort,
          m0Pct: totalInCohort > 0 ? Math.round((m0Buyers / totalInCohort) * 100) : 0,
          m1Pct: totalInCohort > 0 ? Math.round((repeatInCohort / totalInCohort) * 100) : 0,
        };
      });

    // Review Star Distribution (5★..1★)
    const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let totalReviews = 0;
    let ratingSum = 0;
    for (const p of products) {
      for (const r of p.reviews || []) {
        const st = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
        starCounts[st] += 1;
        totalReviews += 1;
        ratingSum += st;
      }
    }
    const ratingDistribution = {
      average: totalReviews > 0 ? Number((ratingSum / totalReviews).toFixed(2)) : 0,
      totalReviews,
      stars: [5, 4, 3, 2, 1].map((star) => ({
        star,
        count: starCounts[star],
        pct: totalReviews > 0 ? Math.round((starCounts[star] / totalReviews) * 100) : 0,
      })),
    };

    const costBreakdown = {
      productCost: Number(totalCostEstimate.toFixed(2)),
      discounts: Number(totalDiscounts.toFixed(2)),
      shippingFees: Number(totalShipping.toFixed(2)),
      netMargin: Number(estimatedProfit.toFixed(2)),
      avgCostPerOrder:
        activeOrders > 0 ? Number((totalCostEstimate / activeOrders).toFixed(2)) : 0,
      revPerBuyer:
        buyingCustomers > 0 ? Number((netRevenue / buyingCustomers).toFixed(2)) : 0,
      marginRatePct:
        netRevenue > 0 ? Number(((estimatedProfit / netRevenue) * 100).toFixed(1)) : 0,
    };

    const recentSlice = dailySeries.slice(-12);

    return res.json({
      dayAnalysis: {
        summary: daySummary,
        hourlySeries,
      },
      fullAnalysis: {
        summary: fullSummary,
        dailySeries,
        sparklines: {
          revenue: recentSlice.map((d) => d.revenue),
          customers: recentSlice.map((d) => d.customers),
          orders: recentSlice.map((d) => d.orders),
          profit: recentSlice.map((d) => d.profit),
        },
        categoryBreakdown,
        geoBreakdown,
        costBreakdown,
        paymentBreakdown: {
          cod: { count: codCount, revenue: Number(codRevenue.toFixed(2)) },
          upi: { count: upiCount, revenue: Number(upiRevenue.toFixed(2)) },
        },
        statusBreakdown,
        topProducts,
        customerAnalytics: {
          signupBuckets,
          cohortRetention,
        },
        productAnalytics: {
          ratingDistribution,
          stackedDailyUnits: dailySeries.slice(-8).map((d) => ({
            label: d.label,
            date: d.date,
            byProduct: productDailyUnits.get(d.date) || {},
          })),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}
