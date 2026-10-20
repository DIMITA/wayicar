import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VehiclePriceRule } from '../vehicles/entities/vehicle-price-rule.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { BookedVehicles, NoBookedVehicles } from './booked-vehicles.port';
import { CompareService } from './compare.service';
import { Favorite } from './entities/favorite.entity';
import { SavedSearch } from './entities/saved-search.entity';
import { SearchHistoryEntry } from './entities/search-history.entity';
import { FavoritesService } from './favorites.service';
import { MeSearchController } from './me-search.controller';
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
    ]),
    VehiclesModule,
  ],
  controllers: [SearchController, MeSearchController],
  providers: [
    VehicleSearchQuery,
    SearchService,
    SearchHistoryService,
    FavoritesService,
    SavedSearchesService,
    CompareService,
    { provide: BookedVehicles, useClass: NoBookedVehicles },
  ],
  exports: [BookedVehicles],
})
export class SearchModule {}
