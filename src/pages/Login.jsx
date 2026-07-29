import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';

const initialValues = {
    email: '',
    password: '',
    staffCode: '',
    pin: '',
};

const Login = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [selectedRole, setSelectedRole] = useState('staff');
    const [values, setValues] = useState(initialValues);
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState(null);
    const [showSecret, setShowSecret] = useState(false);

    useEffect(() => {
        const sessionMessage = localStorage.getItem('sessionMessage');
        if (sessionMessage) {
            setNotice({ type: 'warning', message: sessionMessage });
            localStorage.removeItem('sessionMessage');
        }

        const handler = (event) => {
            const active = document.activeElement;
            const isInputFocused = active && (
                active.tagName === 'INPUT'
                || active.tagName === 'TEXTAREA'
                || active.isContentEditable
            );
            if (isInputFocused) return;

            if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'a') {
                event.preventDefault();
                setSelectedRole((role) => (role === 'admin' ? 'staff' : 'admin'));
                setErrors({});
                setNotice(null);
                setShowSecret(false);
            }
        };

        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, []);

    const roleMeta = useMemo(() => ({
        admin: {
            emailHint: 'admin@rms.com',
        },
        staff: {
            emailHint: 'staff@rms.com',
        },
    }), []);

    const handleChange = (event) => {
        const { name, value } = event.target;
        const nextValue = name === 'pin' ? value.replace(/\D/g, '').slice(0, 4) : value;
        setValues((current) => ({ ...current, [name]: nextValue }));
        setErrors((current) => ({ ...current, [name]: undefined }));
        setNotice(null);
    };

    const validate = () => {
        const nextErrors = {};

        if (selectedRole === 'staff') {
            if (!values.staffCode.trim()) nextErrors.staffCode = 'Please input your staff code!';
            if (!values.pin) nextErrors.pin = 'Please input your PIN!';
            else if (!/^\d{4}$/.test(values.pin)) nextErrors.pin = 'PIN must be exactly 4 digits';
        } else {
            if (!values.email.trim()) nextErrors.email = 'Please input your email!';
            else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) nextErrors.email = 'Invalid email format!';
            if (!values.password) nextErrors.password = 'Please input your password!';
        }

        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!validate()) return;

        setLoading(true);
        setNotice(null);

        try {
            const isStaff = selectedRole === 'staff';
            const payload = isStaff
                ? { staffCode: values.staffCode.trim(), pin: values.pin }
                : { email: values.email.trim(), password: values.password };
            const res = await axiosClient.post(isStaff ? '/auth/staff-login' : '/auth/login', payload);

            sessionStorage.setItem('token', res.token);
            localStorage.setItem('user', JSON.stringify(res.user));
            localStorage.setItem('permissions', JSON.stringify(res.user.permissions || []));
            navigate('/');
        } catch (error) {
            console.error('Login Error:', error);
            setNotice({
                type: 'error',
                message: error.response?.data?.message || 'Login failed! Please check your credentials.',
            });
        } finally {
            setLoading(false);
        }
    };

    const fieldClassName = (field) => `w-full h-12 rounded-2xl border bg-black/20 pl-11 pr-4 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:ring-2 ${
        errors[field]
            ? 'border-red-400/70 focus:border-red-400 focus:ring-red-400/15'
            : 'border-white/10 hover:border-white/20 focus:border-primary focus:ring-primary/20'
    }`;

    const renderField = ({ name, label, type = 'text', placeholder, icon, inputMode, maxLength }) => (
        <label className="block">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{label}</span>
            <span className="relative block">
                <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-slate-500">
                    {icon}
                </span>
                <input
                    name={name}
                    type={type === 'password' && showSecret ? 'text' : type}
                    value={values[name]}
                    onChange={handleChange}
                    placeholder={placeholder}
                    inputMode={inputMode}
                    maxLength={maxLength}
                    autoComplete={name === 'password' ? 'current-password' : 'off'}
                    aria-invalid={Boolean(errors[name])}
                    aria-describedby={errors[name] ? `${name}-error` : undefined}
                    className={`${fieldClassName(name)} ${type === 'password' ? 'pr-12' : ''}`}
                />
                {type === 'password' && (
                    <button
                        type="button"
                        onClick={() => setShowSecret((visible) => !visible)}
                        aria-label={showSecret ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white/5 hover:text-white"
                    >
                        <span className="material-symbols-outlined text-[20px]">{showSecret ? 'visibility_off' : 'visibility'}</span>
                    </button>
                )}
            </span>
            {errors[name] && <span id={`${name}-error`} className="mt-1.5 block text-xs text-red-400">{errors[name]}</span>}
        </label>
    );

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(222,232,146,0.32),_transparent_30%),linear-gradient(135deg,_#518763_0%,_#3f7053_48%,_#263b2e_100%)] px-4 py-8">
            <div className="pointer-events-none absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

            <div className="relative z-10 w-full max-w-md rounded-[28px] border border-[#a3db9a]/40 bg-[#31543d]/95 px-6 py-8 shadow-[0_30px_90px_rgba(38,59,46,0.45)] backdrop-blur-xl sm:px-8">
                <div className="mb-7 text-center">
                    <h1 className="text-3xl font-black tracking-tight text-white">Maison Lucas POS</h1>
                    <p className="mt-2 text-sm uppercase tracking-[0.28em] text-slate-400">Elegant service starts here</p>
                </div>

                {notice && (
                    <div role="alert" className={`mb-5 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${notice.type === 'warning' ? 'border border-amber-400/20 bg-amber-400/10 text-amber-200' : 'border border-red-400/20 bg-red-400/10 text-red-300'}`}>
                        <span className="material-symbols-outlined mt-0.5 text-[19px]">{notice.type === 'warning' ? 'schedule' : 'error'}</span>
                        <span>{notice.message}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    {selectedRole === 'staff' ? (
                        <>
                            {renderField({ name: 'staffCode', label: 'Staff Code', placeholder: 'Enter your staff code', icon: 'person' })}
                            {renderField({ name: 'pin', label: '4-digit PIN', type: 'password', placeholder: 'Enter 4-digit PIN', icon: 'lock', inputMode: 'numeric', maxLength: 4 })}
                        </>
                    ) : (
                        <>
                            {renderField({ name: 'email', label: 'Email Address', type: 'email', placeholder: roleMeta[selectedRole].emailHint, icon: 'person' })}
                            {renderField({ name: 'password', label: 'Password', type: 'password', placeholder: 'Enter your password', icon: 'lock' })}
                        </>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-[#6ca77d] text-base font-black uppercase tracking-[0.18em] text-white shadow-[0_12px_30px_rgba(49,84,61,0.35)] transition-all hover:from-[#3f7053] hover:to-[#518763] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading && <span className="size-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
                        {loading ? 'Signing In' : 'Sign In'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Login;
