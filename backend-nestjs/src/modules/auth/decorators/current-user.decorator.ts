import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../../../generated/prisma/client';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  residentId: number | null;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = request.user;
    if (!user) {
      return undefined;
    }
    return data ? user[data] : user;
  },
);
