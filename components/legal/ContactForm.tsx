'use client';

import React, { useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';

export function ContactForm() {
  const { dict } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      if (!res.ok) {
        setStatus('error');
        return;
      }
      setStatus('success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#1C1C1C] p-6 shadow-sm space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200">
            {dict.contact.nameLabel}
          </span>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[#E5E7EB] dark:border-neutral-700 bg-[#F5F5F5] dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-[#1A1A1A] dark:text-neutral-100 focus:border-[#931800] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200">
            {dict.contact.emailLabel}
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-[#E5E7EB] dark:border-neutral-700 bg-[#F5F5F5] dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-[#1A1A1A] dark:text-neutral-100 focus:border-[#931800] focus:outline-none"
          />
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200">
          {dict.contact.subjectLabel}
        </span>
        <input
          type="text"
          required
          minLength={2}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-xl border border-[#E5E7EB] dark:border-neutral-700 bg-[#F5F5F5] dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-[#1A1A1A] dark:text-neutral-100 focus:border-[#931800] focus:outline-none"
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-[#1A1A1A] dark:text-neutral-200">
          {dict.contact.messageLabel}
        </span>
        <textarea
          required
          minLength={10}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-xl border border-[#E5E7EB] dark:border-neutral-700 bg-[#F5F5F5] dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-[#1A1A1A] dark:text-neutral-100 focus:border-[#931800] focus:outline-none"
        />
      </label>

      {status === 'success' && (
        <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          {dict.contact.successMessage}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="text-sm font-semibold text-[#931800] dark:text-red-400">
          {dict.contact.errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="min-h-[44px] rounded-xl bg-[#931800] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#b32000] disabled:opacity-50 transition-colors cursor-pointer"
      >
        {dict.actions.send}
      </button>
    </form>
  );
}
