import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '../../lib/api';
import type { Broadcast, Employee } from '../../lib/types';
import { BroadcastResultList } from './BroadcastResultList';
import { RecipientPicker } from './RecipientPicker';

const schema = z.object({
  message: z.string().min(1, 'Message is required').max(1600, 'Message is too long'),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  onSent: () => void;
}

export function BroadcastComposer({ onSent }: Props) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sendToAll, setSendToAll] = useState(true);
  const [result, setResult] = useState<Broadcast | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { message: '' } });

  const message = watch('message') ?? '';
  const chars = message.length;
  const segments = chars === 0 ? 0 : chars <= 160 ? 1 : Math.ceil(chars / 153);

  useEffect(() => {
    api.get('/employees', { params: { isActive: 'true', limit: 200 } }).then(({ data }) => {
      setEmployees(data.employees);
    });
  }, []);

  async function onSubmit(values: FormValues) {
    clearErrors('root');
    if (!sendToAll && selected.size === 0) {
      setError('root', { message: 'Select at least one recipient or choose "send to all".' });
      return;
    }

    try {
      const { data } = await api.post('/broadcasts', {
        message: values.message,
        allActive: sendToAll,
        recipientIds: sendToAll ? undefined : Array.from(selected),
      });
      setResult(data.broadcast ? { ...data.broadcast, recipients: data.recipients } : null);
      reset({ message: '' });
      setSelected(new Set());
      onSent();
    } catch (err: unknown) {
      const apiMessage =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        'Failed to send broadcast';
      setError('root', { message: apiMessage });
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Send a Broadcast</h2>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="message">
            Message
          </label>
          <textarea
            id="message"
            rows={4}
            {...register('message')}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            placeholder="e.g. Reminder: mandatory staff meeting Monday at 9am."
          />
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>
              {chars} character(s) · {segments} SMS segment(s)
            </span>
          </div>
          {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message.message}</p>}
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={sendToAll} onChange={(e) => setSendToAll(e.target.checked)} />
          Send to all active employees ({employees.length})
        </label>

        {!sendToAll && (
          <RecipientPicker employees={employees} selected={selected} onChange={setSelected} />
        )}

        {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSubmitting ? 'Sending…' : 'Send Broadcast'}
          </button>
        </div>
      </form>

      {result?.recipients && (
        <div className="mt-5 border-t border-slate-200 pt-4">
          <BroadcastResultList recipients={result.recipients} />
        </div>
      )}
    </div>
  );
}

export default BroadcastComposer;
