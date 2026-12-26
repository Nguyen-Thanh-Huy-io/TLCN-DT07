import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

const SAFE_RELATIVE_PATH_REGEX = /^\/(?![/\\])/;
const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:']);

export interface IsSafeUrlValidationOptions extends ValidationOptions {
  /** Cho phép chuỗi rỗng (hoặc chỉ có khoảng trắng) để xóa URL ở các field @IsOptional(). */
  allowEmpty?: boolean;
}

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function isSafeUrlValue(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  if (hasControlCharacters(value)) return false;

  const trimmed = value.trim();
  if (!trimmed) return false;

  if (SAFE_RELATIVE_PATH_REGEX.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return ALLOWED_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function IsSafeUrl(
  validationOptions?: IsSafeUrlValidationOptions,
): PropertyDecorator {
  const { allowEmpty = false, ...decoratorOptions } = validationOptions ?? {};

  return (object: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'isSafeUrl',
      target: object.constructor,
      propertyName: String(propertyName),
      options: decoratorOptions,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string' || hasControlCharacters(value)) {
            return false;
          }
          if (allowEmpty && value.trim() === '') {
            return true;
          }
          return isSafeUrlValue(value);
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'url'} phải là đường dẫn nội bộ hợp lệ (bắt đầu bằng /) hoặc URL http/https an toàn.`;
        },
      },
    });
  };
}
