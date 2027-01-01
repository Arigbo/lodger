import type { UseFormReturn } from 'react-hook-form';
import type { FormValues } from './schemas';

/** The react-hook-form instance shared by every wizard step. */
export type PropertyForm = UseFormReturn<FormValues>;
