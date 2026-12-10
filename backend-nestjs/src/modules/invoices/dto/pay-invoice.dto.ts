import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { PaymentMethod } from '../../../../generated/prisma/client';

export class PayInvoiceDto {
  @ApiProperty({
    enum: PaymentMethod,
    example: PaymentMethod.CHUYEN_KHOAN,
    description: 'Phương thức thanh toán (TIEN_MAT hoặc CHUYEN_KHOAN)',
  })
  @IsEnum(PaymentMethod, {
    message: 'Phương thức thanh toán phải là TIEN_MAT hoặc CHUYEN_KHOAN',
  })
  paymentMethod: PaymentMethod;
}
