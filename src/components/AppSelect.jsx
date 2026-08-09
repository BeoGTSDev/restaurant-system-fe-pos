// Shared UI component used by several pages.
import React, { useEffect, useRef, useState } from 'react';

const AppSelect = ({
    value,
    onChange,
    options = [],
    placeholder = 'Select an option',
    className = '',
    disabled = false,
    icon = 'tune',
    ariaLabel
}) => {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const normalized = options.map(option => typeof option === 'object'
        ? { value: String(option.value ?? ''), label: option.label, disabled: option.disabled }
        : { value: String(option), label: String(option), disabled: false });
    const selected = normalized.find(option => option.value === String(value ?? ''));

    useEffect(() => {
        // UI helper: removes, closes, or resets close and gives the result or state back to the component.
        const close = event => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        // UI helper: removes, closes, or resets close on escape and gives the result or state back to the component.
        const closeOnEscape = event => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, []);

    // UI helper: runs the choose step and gives the result or state back to the component.
    const choose = option => {
        if (option.disabled) return;
        onChange?.(option.value);
        setOpen(false);
    };

    return <div ref={rootRef} className={`relative ${className}`}>
        <button
            type="button"
            disabled={disabled}
            aria-label={ariaLabel || placeholder}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen(current => !current)}
            className={`flex h-full min-h-11 w-full items-center gap-2 rounded-xl border px-3 text-left text-sm outline-none transition ${open ? 'border-primary bg-primary/[.07] shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_16%,transparent)]' : 'border-slate-200 bg-slate-panel hover:border-primary hover:bg-primary/[.04]'} disabled:cursor-not-allowed disabled:opacity-40`}
        >
            <span className="material-symbols-outlined shrink-0 text-[18px] text-slate-500">{icon}</span>
            <span className={`min-w-0 flex-1 truncate ${selected ? 'text-slate-200' : 'text-slate-500'}`}>{selected?.label || placeholder}</span>
            <span className={`material-symbols-outlined shrink-0 text-[20px] text-slate-500 transition-transform ${open ? 'rotate-180 text-primary' : ''}`}>expand_more</span>
        </button>
        {open && <div role="listbox" className="absolute left-0 right-0 top-[calc(100%+6px)] z-[100] max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-slate-panel p-1.5 shadow-xl">
            {normalized.map((option, index) => {
                const active = option.value === String(value ?? '');
                return <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={option.disabled}
                    key={`${option.value}-${index}`}
                    onClick={() => choose(option)}
                    className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${active ? 'bg-primary/10 text-primary' : 'text-slate-300 hover:bg-primary/[.06] hover:text-primary'} disabled:opacity-35`}
                >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {active && <span className="material-symbols-outlined text-[18px]">check</span>}
                </button>;
            })}
            {!normalized.length && <p className="px-3 py-5 text-center text-xs text-slate-500">No options available</p>}
        </div>}
    </div>;
};

export default AppSelect;
