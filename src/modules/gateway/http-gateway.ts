import { PrismaClient } from '@prisma/client';
import type { SendMessageGateway, SendMessageGatewayInput, SendMessageGatewayResult } from '@/domain/message/send-message-service';

export class HttpSendMessageGateway implements SendMessageGateway {
  constructor(private db: PrismaClient) {}

  async generate(input: SendMessageGatewayInput): Promise<SendMessageGatewayResult> {
    const messages = await this.db.message.findMany({
      where: {
        conversationId: input.conversationId,
        status: 'complete'
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    const openAiMessages = [];
    
    if (input.parameterSnapshot.systemPrompt) {
      openAiMessages.push({
        role: 'system',
        content: input.parameterSnapshot.systemPrompt
      });
    }

    for (const msg of messages) {
      if (msg.role === 'user' || msg.role === 'assistant') {
        openAiMessages.push({
          role: msg.role,
          content: msg.content
        });
      }
    }

    let apiUrl = '';
    let apiKey = '';
    let actualModelId = '';

    if (input.providerId === 'deepseek') {
      apiUrl = 'https://api.deepseek.com/chat/completions';
      apiKey = process.env.DEEPSEEK_API_KEY || '';
      actualModelId = input.modelId.split(':')[1];
    } else if (input.providerId === 'volcengine') {
      apiUrl = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
      apiKey = process.env.VOLCENGINE_API_KEY || '';
      actualModelId = process.env.VOLCENGINE_EP_ID || input.modelId.split(':')[1];
    } else {
      throw new Error(`Provider ${input.providerId} not supported by HttpSendMessageGateway yet`);
    }

    if (!apiKey) {
      throw new Error(`API Key for ${input.providerId} is missing in environment variables.`);
    }

    const payload = {
      model: actualModelId,
      messages: openAiMessages,
      temperature: input.parameterSnapshot.temperature,
      top_p: input.parameterSnapshot.topP,
      max_tokens: input.parameterSnapshot.maxTokens
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Gateway error for ${input.providerId}:`, errorText);
      const error: any = new Error(`GATEWAY_ERROR: ${response.statusText}`);
      error.code = response.status === 504 ? 'MODEL_TIMEOUT' : 'MODEL_UNAVAILABLE';
      throw error;
    }

    const data = await response.json();
    const assistantContent = data.choices?.[0]?.message?.content || '';

    return {
      content: assistantContent
    };
  }
}
