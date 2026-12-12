import { HumanCheckDto } from '../common/anti-spam.js';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const number = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : value;

export class CreateReviewDto extends HumanCheckDto {
  @IsString()
  productId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 80)
  title?: string;

  @Transform(trim)
  @IsString()
  @Length(10, 1000)
  body: string;
}

export class UpdateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 80)
  title?: string;

  @Transform(trim)
  @IsString()
  @Length(10, 1000)
  body: string;
}

export class RejectReviewDto {
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  reason: string;
}

export class ReviewsQueryDto {
  @IsString()
  product: string;

  @IsOptional()
  @Transform(number)
  @IsInt()
  @Min(1)
  page?: number;
}

export class AdminReviewsQueryDto {
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED'])
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
}
