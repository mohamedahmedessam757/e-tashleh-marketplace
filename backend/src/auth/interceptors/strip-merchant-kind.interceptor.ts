import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { canSeeMerchantKind, stripMerchantKind } from '../../common/merchant-kind.util';

/**
 * merchantKind is an admin-only classification.
 * Runs after JwtAuthGuard so req.user is available.
 */
@Injectable()
export class StripMerchantKindInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const role = req?.user?.role;
    if (canSeeMerchantKind(role)) {
      return next.handle();
    }
    return next.handle().pipe(map((data) => stripMerchantKind(data)));
  }
}
