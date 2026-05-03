import type { PrismaClient } from '@prisma/client';

import { findModelById, isModelConfigured } from '@/modules/model/catalog';

export async function findOrCreateModelInfo(
  prisma: PrismaClient,
  modelId: string
) {
  const existingModel = await prisma.modelInfo.findUnique({
    where: {
      id: modelId
    }
  });

  if (existingModel) {
    return existingModel;
  }

  const catalogModel = findModelById(modelId);

  if (!catalogModel || !isModelConfigured(catalogModel)) {
    return null;
  }

  return prisma.modelInfo.upsert({
    where: {
      id: catalogModel.id
    },
    update: {},
    create: {
      id: catalogModel.id,
      providerId: catalogModel.providerId,
      providerName: catalogModel.providerName,
      modelKey: catalogModel.modelKey,
      displayName: catalogModel.displayName,
      shortName: catalogModel.shortName,
      description: catalogModel.description,
      defaultParameters: catalogModel.defaultParameters
    }
  });
}
