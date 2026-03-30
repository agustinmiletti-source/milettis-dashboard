import { useState } from 'react';
import { ZodSchema } from 'zod';
import { toast } from 'sonner';

export function useFormValidation<T>(schema: ZodSchema) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (data: T): boolean => {
    const result = schema.safeParse(data);

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      const errorMap: Record<string, string> = {};
      let firstError = "";

      Object.entries(fieldErrors).forEach(([key, messages]) => {
        const message = (messages as string[] | undefined)?.[0] || "Error en validación";
        errorMap[key] = message;
        if (!firstError) firstError = message;
      });

      setErrors(errorMap);
      if (firstError) toast.error(`Validación: ${firstError}`);

      return false;
    }

    setErrors({});
    return true;
  };

  const clearError = (field: string) => {
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  };

  return { errors, validate, clearError };
}
