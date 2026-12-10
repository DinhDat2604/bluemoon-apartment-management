import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { QueryMyInvoicesDto } from './dto/query-my-invoices.dto';
import { ResidentPortalService } from './resident-portal.service';

@ApiTags('ResidentPortal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.RESIDENT)
@Controller('resident-portal')
export class ResidentPortalController {
  constructor(
    private readonly residentPortalService: ResidentPortalService,
  ) {}

  @Get('my-apartment')
  @ApiOperation({
    summary:
      'Xem thông tin căn hộ, hộ gia đình và danh sách thành viên của cư dân đang đăng nhập',
  })
  getMyApartment(@CurrentUser('id') userId: number) {
    return this.residentPortalService.getMyApartment(userId);
  }

  @Get('my-invoices')
  @ApiOperation({
    summary:
      'Xem danh sách hóa đơn của căn hộ thuộc tài khoản cư dân đang đăng nhập',
  })
  getMyInvoices(
    @CurrentUser('id') userId: number,
    @Query() query: QueryMyInvoicesDto,
  ) {
    return this.residentPortalService.getMyInvoices(userId, query);
  }

  @Get('contributions')
  @ApiOperation({
    summary:
      'Xem danh sách các đợt quỹ tự nguyện công khai và lịch sử ủng hộ của hộ gia đình đang đăng nhập',
  })
  getContributions(@CurrentUser('id') userId: number) {
    return this.residentPortalService.getContributions(userId);
  }
}
