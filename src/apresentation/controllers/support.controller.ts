import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupportService } from '../../application/support/support.service';
import { RequirePermission } from '../../common/security/decorators';
import { RequestSupportDto } from '../dto/support.dto';

@ApiTags('Support')
@ApiBearerAuth()
@Controller('support-access')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  /** Plataforma solicita acesso temporário. */
  @Post()
  @RequirePermission('support:request')
  @ApiOperation({ summary: 'Solicitar acesso de suporte' })
  request(@Body() dto: RequestSupportDto) {
    return this.support.request(dto);
  }

  /** Solicitações feitas pela plataforma. */
  @Get('mine')
  @RequirePermission('support:request')
  @ApiOperation({ summary: 'Minhas solicitações' })
  mine() {
    return this.support.mine();
  }

  /** Plataforma abre sessão assistida em acesso aprovado. */
  @Post(':id/session')
  @HttpCode(200)
  @RequirePermission('support:request')
  @ApiOperation({ summary: 'Abrir sessão de suporte' })
  session(@Param('id', ParseUUIDPipe) id: string) {
    return this.support.openSession(id);
  }

  /** Solicitações recebidas pela organização. */
  @Get()
  @RequirePermission('support:approve')
  @ApiOperation({ summary: 'Solicitações de suporte da organização' })
  list() {
    return this.support.listForTenant();
  }

  /** Organização aprova. */
  @Post(':id/approve')
  @HttpCode(200)
  @RequirePermission('support:approve')
  @ApiOperation({ summary: 'Aprovar suporte' })
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.support.approve(id);
  }

  /** Organização recusa. */
  @Post(':id/reject')
  @HttpCode(200)
  @RequirePermission('support:approve')
  @ApiOperation({ summary: 'Recusar suporte' })
  reject(@Param('id', ParseUUIDPipe) id: string) {
    return this.support.reject(id);
  }

  /** Organização revoga. */
  @Post(':id/revoke')
  @HttpCode(200)
  @RequirePermission('support:approve')
  @ApiOperation({ summary: 'Revogar suporte' })
  revoke(@Param('id', ParseUUIDPipe) id: string) {
    return this.support.revoke(id);
  }
}
