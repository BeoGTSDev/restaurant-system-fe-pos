import React, { useMemo, useState, useEffect } from 'react';
import { Form, Input, Button, message } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import axiosClient from '../api/axiosClient';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [loading, setLoading] = useState(false);
    // Make staff the default — admin access toggles the same page (no popup)
    const [selectedRole, setSelectedRole] = useState('staff');

    // Shortcut: Ctrl+Shift+A to toggle between admin and staff (ignore when typing)
    useEffect(() => {
        const handler = (e) => {
            // avoid triggering when focusing inputs
            const active = document.activeElement;
            const isInputFocused = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
            if (isInputFocused) return;

            if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'a' || e.key === 'A')) {
                e.preventDefault();
                setSelectedRole((prev) => (prev === 'admin' ? 'staff' : 'admin'));
            }
        };

        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, []);
    const navigate = useNavigate();

    const roleMeta = useMemo(() => ({
        admin: {
            label: 'Administrator',
            helper: 'Manage staff, reports, and system settings.',
            emailHint: 'admin@rms.com',
        },
        staff: {
            label: 'Staff',
            helper: 'Quick access for daily POS operations.',
            emailHint: 'staff@rms.com',
        },
    }), []);

    const onFinish = async (values) => {
        setLoading(true);
        try {
            const isStaff = selectedRole === 'staff';
            const payload = isStaff
                ? { staffCode: values.staffCode, pin: values.pin }
                : { email: values.email, password: values.password };

            const res = await axiosClient.post(isStaff ? '/auth/staff-login' : '/auth/login', payload);

            localStorage.setItem('token', res.token);
            localStorage.setItem('user', JSON.stringify(res.user));
            // store permissions separately for quick access
            localStorage.setItem('permissions', JSON.stringify(res.user.permissions || []));

            message.success(`Welcome back, ${res.user.fullName}!`);
            navigate('/');

        } catch (error) {
            console.error('Login Error:', error);
            message.error(error.response?.data?.message || 'Login failed! Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen relative overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(116,47,55,0.28),_transparent_28%),linear-gradient(135deg,_#241819_0%,_#1a1314_45%,_#0f0b0c_100%)] flex items-center justify-center px-4 py-8">
            <div className="absolute inset-0 opacity-40 pointer-events-none" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

            <div className="relative z-10 w-full max-w-md rounded-[28px] border border-white/10 bg-[#22191a]/95 shadow-[0_30px_90px_rgba(0,0,0,0.45)] backdrop-blur-xl px-6 py-8 sm:px-8">
                <div className="text-center mb-7">
                    <h1 className="text-3xl font-black tracking-tight text-white">Restaurant POS System</h1>
                    <p className="mt-2 text-sm uppercase tracking-[0.28em] text-slate-400">Elegant service starts here</p>
                </div>

                <Form
                    name="login_form"
                    onFinish={onFinish}
                    layout="vertical"
                    size="large"
                    initialValues={{ email: '', password: '', staffCode: '', pin: '' }}
                    className="login-form"
                >
                    {selectedRole === 'staff' ? (
                        <>
                            <Form.Item
                                name="staffCode"
                                label={<span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Staff Code</span>}
                                rules={[{ required: true, message: 'Please input your staff code!' }]}
                            >
                                <Input
                                    prefix={<UserOutlined className="text-slate-500" />}
                                    placeholder="Enter your staff code"
                                    className="h-12 rounded-2xl border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                                />
                            </Form.Item>

                            <Form.Item
                                name="pin"
                                label={<span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">4-digit PIN</span>}
                                rules={[
                                    { required: true, message: 'Please input your PIN!' },
                                    { len: 4, message: 'PIN must be exactly 4 digits' },
                                    { pattern: /^\d{4}$/, message: 'PIN must contain only digits' },
                                ]}
                            >
                                <Input.Password
                                    prefix={<LockOutlined className="text-slate-500" />}
                                    maxLength={4}
                                    inputMode="numeric"
                                    placeholder="Enter 4-digit PIN"
                                    className="h-12 rounded-2xl border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                                />
                            </Form.Item>
                        </>
                    ) : (
                        <>
                            <Form.Item
                                name="email"
                                label={<span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Email Address</span>}
                                rules={[
                                    { required: true, message: 'Please input your email!' },
                                    { type: 'email', message: 'Invalid email format!' }
                                ]}
                            >
                                <Input
                                    prefix={<UserOutlined className="text-slate-500" />}
                                    placeholder={roleMeta[selectedRole].emailHint}
                                    className="h-12 rounded-2xl border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                                />
                            </Form.Item>

                            <Form.Item
                                name="password"
                                label={<span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Password</span>}
                                rules={[{ required: true, message: 'Please input your password!' }]}
                            >
                                <Input.Password
                                    prefix={<LockOutlined className="text-slate-500" />}
                                    placeholder="Enter your password"
                                    className="h-12 rounded-2xl border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                                />
                            </Form.Item>
                        </>
                    )}

                    <Form.Item className="mb-0">
                        <Button
                            type="primary"
                            htmlType="submit"
                            block
                            loading={loading}
                            className="h-14 rounded-2xl border-0 bg-gradient-to-r from-primary to-[#a24552] text-base font-black uppercase tracking-[0.18em] shadow-[0_12px_30px_rgba(116,47,55,0.35)] hover:!from-[#8d3c47] hover:!to-[#b54e5c]"
                        >
                            Sign In
                        </Button>
                    </Form.Item>
                </Form>

                {/* Admin sign-in is handled inline via role toggle (Ctrl/Cmd+Shift+A). Press same shortcut to return to Staff. */}
            </div>
        </div>
    );
};

export default Login;