import { PartialType } from '@nestjs/swagger';
import { CreateContributionCampaignDto } from './create-contribution-campaign.dto';

export class UpdateContributionCampaignDto extends PartialType(
  CreateContributionCampaignDto,
) {}
