import { Controller, Get, Query } from '@nestjs/common';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  query(@Query('q') q?: string, @Query('limit') limit?: string) {
    const n = Math.min(Math.max(Number(limit ?? 8) || 8, 1), 20);
    return this.search.search(q ?? '', n);
  }
}
