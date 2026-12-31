import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Public } from '../../common/auth/auth-user';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { ReviewModerationService } from './review-moderation.service';
import { ReviewQueryService } from './review-query.service';
import {
  ReviewReportDto,
  ResponseDto,
  ReviewDto,
  PublicReviewsQueryDto,
  CaseMessageDto,
} from './reviews.dto';
import { ReviewsService } from './reviews.service';

const Id = () => Param('id', ParseUUIDPipe);

/**
 * Avis des parties d'une location (MFC-10A, 10C, 10D), profils publics (MFC-10B) et historique
 * personnel (MFC-10E).
 */
@Controller()
export class ReviewsController {
  constructor(
    private readonly reviews: ReviewsService,
    private readonly query: ReviewQueryService,
    private readonly moderation: ReviewModerationService,
  ) {}

  @Get('bookings/:id/reviews')
  async ofBooking(@CurrentUser() user: AuthUser, @Id() id: string) {
    const { booking, reviews } = await this.reviews.ofBooking(user, id);
    return this.query.ofBooking(user, booking, reviews);
  }

  @Put('bookings/:id/reviews/mine')
  async saveDraft(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ReviewDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.reviews.partyOf(user, id, client);
    await this.reviews.saveDraft(ctx, dto);
    return this.ofBooking(user, id);
  }

  @Post('bookings/:id/reviews/mine/submit')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(IdempotencyInterceptor)
  async submit(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ReviewDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.reviews.partyOf(user, id, client);
    await this.reviews.submit(ctx, dto);
    return this.ofBooking(user, id);
  }

  @Patch('reviews/:id')
  async edit(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ReviewDto,
    @Client() client: ClientContext,
  ) {
    const review = await this.reviews.edit(user, id, dto, client);
    return this.ofBooking(user, review.bookingId);
  }

  @Post('reviews/:id/response')
  @HttpCode(HttpStatus.OK)
  async respond(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ResponseDto,
    @Client() client: ClientContext,
  ) {
    const review = await this.reviews.respond(user, id, dto.text, client);
    return this.ofBooking(user, review.bookingId);
  }

  @Patch('reviews/:id/response')
  async editResponse(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ResponseDto,
    @Client() client: ClientContext,
  ) {
    const review = await this.reviews.editResponse(user, id, dto.text, client);
    return this.ofBooking(user, review.bookingId);
  }

  @Post('reviews/:id/reports')
  @UseInterceptors(IdempotencyInterceptor)
  report(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ReviewReportDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.report(user, id, dto, client);
  }

  @Get('me/reviews')
  mine(@CurrentUser() user: AuthUser) {
    return this.query.mine(user);
  }

  @Get('me/review-cases')
  myCases(@CurrentUser() user: AuthUser) {
    return this.moderation.myCases(user);
  }

  @Post('review-cases/:id/info')
  @HttpCode(HttpStatus.OK)
  provideInfo(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: CaseMessageDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.provideInfo(user, id, dto.message, client);
  }

  @Post('review-cases/:id/contest')
  @HttpCode(HttpStatus.OK)
  contest(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: CaseMessageDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.contest(user, id, dto.message, client);
  }
}

/** Notes et avis publics : fiche véhicule (ECR-08), profils (ECR-15). */
@Controller()
@Public()
export class PublicReviewsController {
  constructor(private readonly query: ReviewQueryService) {}

  @Get('vehicles/:id/reviews')
  ofVehicle(@Id() id: string, @Query() query: PublicReviewsQueryDto) {
    return this.query.ofVehicle(id, query.page, query.pageSize);
  }

  @Get('users/:id/reviews')
  ofUser(@Id() id: string, @Query() query: PublicReviewsQueryDto) {
    return this.query.ofUser(id, query.as ?? 'OWNER', query.page, query.pageSize);
  }

  @Get('users/:id/reputation')
  reputation(@Id() id: string) {
    return this.query.reputationOf(id);
  }
}
