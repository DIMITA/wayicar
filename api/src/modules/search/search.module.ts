import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VehiclePriceRule } from '../vehicles/entities/vehicle-price-rule.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { BookingsCoreModule } from '../bookings/bookings-core.module';
import { CompareService } from './compare.service';
import { Favorite } from './entities/favorite.entity';
import { RecommendationDismissal } from './entities/recommendation-dismissal.entity';
import { SavedSearch } from './entities/saved-search.entity';
import { SearchHistoryEntry } from './entities/search-history.entity';
import { FavoritesService } from './favorites.service';
import { MeSearchController } from './me-search.controller';
import { RecommendationsService } from './recommendations.service';
import { SavedSearchesService } from './saved-searches.service';
import { SearchHistoryService } from './search-history.service';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { VehicleSearchQuery } from './vehicle-search.query';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Vehicle,
      VehiclePriceRule,
      Favorite,
      SavedSearch,
      SearchHistoryEntry,
      RecommendationDismissal,
    ]),
    VehiclesModule,
    BookingsCoreModule,
  ],
  controllers: [SearchController, MeSearchController],
  providers: [
    VehicleSearchQuery,
    SearchService,
    SearchHistoryService,
    FavoritesService,
    SavedSearchesService,
    CompareService,
    RecommendationsService,
  ],
  exports: [BookingsCoreModule],
})
export class SearchModule {}
