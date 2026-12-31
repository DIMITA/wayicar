import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../../common/auth/auth-user';
import { FavoritesService } from './favorites.service';
import { RecommendationsService } from './recommendations.service';
import { SavedSearchesService } from './saved-searches.service';
import { SearchHistoryService } from './search-history.service';
import { SavedSearchDto } from './search.dto';

/** Favoris, recherches sauvegardées et historique de l'utilisateur connecté (MFC-04A, B, F). */
@Controller('me')
export class MeSearchController {
  constructor(
    private readonly favorites: FavoritesService,
    private readonly saved: SavedSearchesService,
    private readonly history: SearchHistoryService,
    private readonly recommendations: RecommendationsService,
  ) {}

  /** Chaque suggestion porte sa raison ; elle ne réserve et ne modifie rien. */
  @Get('recommendations')
  recommended(@CurrentUser() user: AuthUser) {
    return this.recommendations.forUser(user);
  }

  @Post('recommendations/:vehicleId/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismiss(@CurrentUser() user: AuthUser, @Param('vehicleId', ParseUUIDPipe) vehicleId: string) {
    return this.recommendations.dismiss(user.id, vehicleId);
  }

  @Get('favorites')
  listFavorites(@CurrentUser() user: AuthUser) {
    return this.favorites.list(user.id);
  }

  @Get('favorites/ids')
  favoriteIds(@CurrentUser() user: AuthUser) {
    return this.favorites.ids(user.id);
  }

  @Put('favorites/:vehicleId')
  addFavorite(@CurrentUser() user: AuthUser, @Param('vehicleId', ParseUUIDPipe) vehicleId: string) {
    return this.favorites.add(user.id, vehicleId);
  }

  @Delete('favorites/:vehicleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeFavorite(
    @CurrentUser() user: AuthUser,
    @Param('vehicleId', ParseUUIDPipe) vehicleId: string,
  ) {
    return this.favorites.remove(user.id, vehicleId);
  }

  @Get('saved-searches')
  listSaved(@CurrentUser() user: AuthUser) {
    return this.saved.list(user.id);
  }

  @Post('saved-searches')
  save(@CurrentUser() user: AuthUser, @Body() dto: SavedSearchDto) {
    return this.saved.create(user.id, dto);
  }

  @Delete('saved-searches/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeSaved(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.saved.remove(user.id, id);
  }

  @Get('search-history')
  searchHistory(@CurrentUser() user: AuthUser) {
    return this.history.list(user.id);
  }

  @Delete('search-history')
  @HttpCode(HttpStatus.NO_CONTENT)
  clearHistory(@CurrentUser() user: AuthUser) {
    return this.history.clear(user.id);
  }
}
