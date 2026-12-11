import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RegionalConfigurationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lista as configurações regionais ativas, em ordem alfabética. */
  findAllActive() {
    return this.prisma.regionalConfiguration.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
  }
}
