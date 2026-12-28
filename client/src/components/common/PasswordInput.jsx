import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

/**
 * Reusable password/secret input with instant show/hide toggle.
 */
export function PasswordInput({
  value,
  onChange,
  className = '',
  buttonClassName = 'text-black/50 hover:text-black',
  ...rest
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...rest}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide' : 'Show'}
        className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg transition cursor-pointer ${buttonClassName}`}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
