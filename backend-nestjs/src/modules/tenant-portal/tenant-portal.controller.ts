import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { QueryMyInvoicesDto } from './dto/query-my-invoices.dto';
import { TenantPortalService } from './tenant-portal.service';

@ApiTags('TenantPortal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TENANT)
@Controller('tenant-portal')
export class TenantPortalController {
  constructor(private readonly tenantPortalService: TenantPortalService) {}

  @Get('my-room')
  @ApiOperation({
    summary:
      'Xem thông tin phòng và các thành viên đang cư trú của tài khoản khách thuê hiện tại',
  })
  getMyRoom(@CurrentUser('id') userId: number) {
    return this.tenantPortalService.getMyRoom(userId);
  }

  @Get('my-invoices')
  @ApiOperation({
    summary:
      'Tra cứu toàn bộ hóa đơn tiền phòng và điện nước của phòng đang thuê',
  })
  getMyInvoices(
    @CurrentUser('id') userId: number,
    @Query() query: QueryMyInvoicesDto,
  ) {
    return this.tenantPortalService.getMyInvoices(userId, query);
  }
}
