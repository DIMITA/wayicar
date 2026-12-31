import { Controller, Get, Query } from '@nestjs/common';
import { AuthUser, OptionalAuth, OptionalUser, Public } from '../../common/auth/auth-user';
import { CompareService } from './compare.service';
import { RecommendationsService } from './recommendations.service';
import {
  CompareQueryDto,
  InterpretQueryDto,
  SearchCriteriaDto,
  SearchQueryDto,
} from './search.dto';
import { SearchService } from './search.service';

/** Recherche publique : visiteurs et utilisateurs connectés (MFC-04A à MFC-04E). */
@Controller('search')
export class SearchController {
  constructor(
    private readonly search: SearchService,
    private readonly comparison: CompareService,
    private readonly recommendations: RecommendationsService,
  ) {}

  /** « SUV automatique à Cotonou à moins de 40 000 » → critères de recherche (MFC-15). */
  @Get('interpret')
  @Public()
  interpret(@Query() { q }: InterpretQueryDto) {
    return this.recommendations.interpret(q);
  }

  /** Connecté : l'historique est enregistré et les favoris sont signalés. */
  @Get('vehicles')
  @OptionalAuth()
  vehicles(@Query() query: SearchQueryDto, @OptionalUser() user: AuthUser | null) {
    return this.search.search(query, user);
  }

  @Get('vehicles/map')
  @Public()
  map(@Query() query: SearchCriteriaDto) {
    return this.search.map(query);
  }

  @Get('vehicles/facets')
  @Public()
  facets(@Query() query: SearchCriteriaDto) {
    return this.search.facets(query);
  }

  @Get('compare')
  @Public()
  compare(@Query() query: CompareQueryDto) {
    return this.comparison.compare(query);
  }
}
