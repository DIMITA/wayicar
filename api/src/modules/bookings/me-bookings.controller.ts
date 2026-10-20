import { Controller, Get, Header, Query } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../../common/auth/auth-user';
import { BookingQueryService } from './booking-query.service';
import { BookingListQueryDto } from './bookings.dto';

/** « Mes réservations » (MFC-05G) : comme locataire et comme propriétaire. */
@Controller('me/bookings')
export class MeBookingsController {
  constructor(private readonly query: BookingQueryService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: BookingListQueryDto) {
    return this.query.list(user, query);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="reservations-wayicar.csv"')
  @Header('Cache-Control', 'no-store')
  export(@CurrentUser() user: AuthUser, @Query() query: BookingListQueryDto) {
    return this.query.exportCsv(user, query);
  }
}
