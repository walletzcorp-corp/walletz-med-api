import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserService } from '../../application/user/user.service';
import { RequirePermission } from '../../common/security/decorators';
import { ChangeStatusDto } from '../dto/organization.dto';
import {
  AddMembershipDto,
  InviteUserDto,
  ListUsersQueryDto,
  PromoteAdminDto,
  UpdateMembershipDto,
} from '../dto/user.dto';

@ApiTags('Users')
@ApiBearerAuth()
@Controller()
export class UserController {
  constructor(private readonly users: UserService) {}

  /** Lista usuários do tenant. */
  @Get('users')
  @RequirePermission('user:read')
  @ApiOperation({ summary: 'Listar usuários' })
  list(@Query() query: ListUsersQueryDto) {
    return this.users.list(query);
  }

  /** Convida um usuário. */
  @Post('users/invite')
  @RequirePermission('user:invite')
  @ApiOperation({ summary: 'Convidar usuário' })
  invite(@Body() dto: InviteUserDto) {
    return this.users.invite(dto);
  }

  /** Detalhe do usuário. */
  @Get('users/:id')
  @RequirePermission('user:read')
  @ApiOperation({ summary: 'Obter usuário' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.get(id);
  }

  /** Reenvia convite. */
  @Post('users/:id/resend-invite')
  @HttpCode(200)
  @RequirePermission('user:invite')
  @ApiOperation({ summary: 'Reenviar convite' })
  resend(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.resendInvite(id);
  }

  /** Bloqueia, reativa ou encerra usuário (ação crítica). */
  @Post('users/:id/status')
  @HttpCode(200)
  @RequirePermission('user:manage')
  @ApiOperation({ summary: 'Mudar status do usuário' })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.users.changeStatus(id, dto);
  }

  /** Histórico de estados. */
  @Get('users/:id/history')
  @RequirePermission('user:read')
  @ApiOperation({ summary: 'Histórico do usuário' })
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.getHistory(id);
  }

  /** Adiciona vínculo de acesso (ação crítica). */
  @Post('users/:id/memberships')
  @RequirePermission('membership:manage')
  @ApiOperation({ summary: 'Adicionar vínculo de acesso' })
  addMembership(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddMembershipDto,
  ) {
    return this.users.addMembership(id, dto);
  }

  /** Promove um usuário a administrador da organização (ação crítica, exige motivo). */
  @Post('users/:id/promote-admin')
  @HttpCode(200)
  @RequirePermission('membership:manage')
  @ApiOperation({ summary: 'Promover usuário a administrador' })
  promoteToAdmin(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PromoteAdminDto,
  ) {
    return this.users.promoteToAdmin(id, dto.reason);
  }

  /** Altera/encerra vínculo de acesso (ação crítica). */
  @Patch('memberships/:id')
  @RequirePermission('membership:manage')
  @ApiOperation({ summary: 'Atualizar vínculo de acesso' })
  updateMembership(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMembershipDto,
  ) {
    return this.users.updateMembership(id, dto);
  }
}
