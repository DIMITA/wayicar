import { Controller, Get, Header, Query } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { BookingQueryService } from './booking-query.service';
import { BookingListQueryDto, BookingRoleFilter } from './bookings.dto';

/** « Mes réservations » (MFC-05G) : comme locataire et comme propriétaire. */
@Controller('me/bookings')
@Delegable(FleetPermission.Bookings)
export class MeBookingsController {
  constructor(private readonly query: BookingQueryService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: BookingListQueryDto) {
    return this.query.list(user, scoped(user, query));
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="reservations-wayicar.csv"')
  @Header('Cache-Control', 'no-store')
  export(@CurrentUser() user: AuthUser, @Query() query: BookingListQueryDto) {
    return this.query.exportCsv(user, scoped(user, query));
  }
}

/** Un gestionnaire ne voit que les locations du parc, pas celles du propriétaire comme conducteur. */
const scoped = (user: AuthUser, query: BookingListQueryDto): BookingListQueryDto =>
  user.actorId ? { ...query, role: BookingRoleFilter.Owner } : query;
