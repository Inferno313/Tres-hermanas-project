import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '../../lib/api';
import type { Employee } from '../../lib/types';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  role: z.enum(['SERVER', 'BUSSER']),
  accessLevel: z.enum(['STAFF', 'MANAGER']),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  maxWeeklyHours: z.coerce.number().int().min(1).max(80),
});

// z.coerce.number() makes the raw form input type (string | number) differ
// from the parsed output type (number) — react-hook-form's 3rd generic
// carries the post-validation shape so zodResolver's types line up.
type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

interface Props {
  onClose: () => void;
  onCreated: (employee: Employee) => void;
}

export function AddEmployeeModal({ onClose, onCreated }: Props) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'SERVER', accessLevel: 'STAFF', maxWeeklyHours: 40 },
  });

  async function onSubmit(values: FormValues) {
    try {
      const { data } = await api.post('/employees', values);
      onCreated(data.employee);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        'Failed to create employee';
      setError('root', { message });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Add Employee</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              {...register('name')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="role">
              Role
            </label>
            <select
              id="role"
              {...register('role')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="SERVER">Server</option>
              <option value="BUSSER">Busser</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              {...register('email')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="phone">
              Phone (optional)
            </label>
            <input
              id="phone"
              {...register('phone')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={watch('accessLevel') === 'MANAGER'}
              onChange={(e) => setValue('accessLevel', e.target.checked ? 'MANAGER' : 'STAFF')}
            />
            Owner/Manager access (can send broadcast SMS)
          </label>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="maxWeeklyHours">
              Max Weekly Hours
            </label>
            <input
              id="maxWeeklyHours"
              type="number"
              {...register('maxWeeklyHours')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.maxWeeklyHours && (
              <p className="mt-1 text-xs text-red-600">{errors.maxWeeklyHours.message}</p>
            )}
          </div>

          {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Creating…' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddEmployeeModal;
