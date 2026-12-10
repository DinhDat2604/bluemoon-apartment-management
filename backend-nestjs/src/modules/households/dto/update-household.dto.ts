import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateHouseholdDto } from './create-household.dto';

export class UpdateHouseholdDto extends PartialType(CreateHouseholdDto) {
  @ApiPropertyOptional({
    example: true,
    description: 'Trạng thái hộ đang cư trú (false để kết thúc cư trú)',
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive phải là kiểu boolean' })
  isActive?: boolean;
}
