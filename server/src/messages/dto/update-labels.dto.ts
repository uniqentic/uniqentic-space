import { ArrayMaxSize, IsArray, IsString } from 'class-validator';

export class UpdateLabelsDto {
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  labels!: string[];
}
