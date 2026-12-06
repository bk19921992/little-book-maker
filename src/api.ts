import {recoverSceneDraft} from './lib/sceneRecovery';
import type { SceneLedger } from '../supabase/functions/_shared/sceneLedger';
import { StoryConfig, StoryOutline, StoryPage, PlanResponse, WriteResponse, ExportResponse, PrintOrderResponse, PageSizePreset, PageLayout } from './types';
import type { ImageConfig } from './lib/imageRequest';
import type { ShippingAddress } from '../supabase/functions/create-print-order/print.ts';
import type { ImageJobItem, ImageJobStep } from './lib/imageJob';
import { formatSupabaseConnectionError, supabase, supabaseConfigError } from '@/integrations/supabase/client';
import { extractFunctionError } from './lib/functionError';
import { exportRequestBody } from './lib/backMatter';


// API client for communicating with Supabase edge functions
class APIClient {
  private async invokeFunction<T>(functionName: string, body: unknown, retryOnSendFailure = true): Promise<T> {
    try {
      if (supabaseConfigError) {
        throw new Error(supabaseConfigError);
      }

      const { data, error } = await supabase.functions.invoke(functionName, { body });

      if (error) {
        if(functionName === 'story-plan') { const recovered=await recoverSceneDraft(error); if(recovered)return recovered as T; }
        console.error(`Error calling ${functionName}:`, error);
        const msg = error.message || 'Edge Function error';
        // Retry once if the request failed to send (common transient issue)
        if (retryOnSendFailure && msg.includes('Failed to send a request to the Edge Function')) {
          console.warn(`[${functionName}] Retry after transient send failure...`);
          await new Promise((r) => setTimeout(r, 600));
          const retry = await supabase.functions.invoke(functionName, { body });
          if (retry.error) {
            throw new Error(`[${functionName}] ${await extractFunctionError(retry.error)}`);
          }
          return retry.data as T;
        }
        throw new Error(`[${functionName}] ${await extractFunctionError(error)}`);
      }

      return data as T;
    } catch (error) {
      console.error(`Error invoking function ${functionName}:`, error);
      if (error instanceof Error) {
        // Surface a clearer message including the function name
        throw new Error(`[${functionName}] ${formatSupabaseConnectionError(error)}`);
      }
      throw new Error(`[${functionName}] Failed to invoke`);
    }
  }

  async planStory(config: StoryConfig, storyId: string): Promise<PlanResponse> {
    return this.invokeFunction<PlanResponse>('story-plan', { config, storyId }, false);
  }

  async writeStory(config: StoryConfig, outline: StoryOutline, storyId: string): Promise<WriteResponse> {
    return this.invokeFunction<WriteResponse>('story-write', { config, outline, storyId });
  }

  // Durable illustration job (see supabase/functions/generate-images/jobs.ts):
  // start queues the book and charges usage once; each step is one
  // generate->review attempt; status returns every item with its image.
  async startImageJob(
    pageSize: PageSizePreset,
    pageLayout: PageLayout,
    prompts: { page: number; prompt: string; text?: string; visualBrief?: string }[],
    includeCover: boolean,
    config: ImageConfig,
    storyId: string,
    referenceImage?: string,
    sceneLedger?: SceneLedger,
    title?: string,
    startKey?: string
  ): Promise<{ jobId: string; items: ImageJobItem[] }> {
    return this.invokeFunction('generate-images', { action: 'start', pageSize, pageLayout, prompts, includeCover, config, storyId, referenceImage, sceneLedger, title, startKey }, false);
  }

  async cancelImageJob(jobId: string): Promise<void> {
    const result = await this.invokeFunction<{ cancelled: boolean }>('generate-images', { action: 'cancel', jobId }, false);
    if (result.cancelled !== true) throw new Error('Could not confirm that the drawing job stopped.');
  }

  async stepImageJob(jobId: string): Promise<ImageJobStep> {
    return this.invokeFunction('generate-images', { action: 'step', jobId });
  }

  async imageJobStatus(jobId: string): Promise<{ jobStatus: 'running' | 'done'; items: ImageJobItem[] }> {
    const base = { action: 'status', jobId };
    type Status = { jobStatus: 'running' | 'done'; items: ImageJobItem[]; summaryOnly?: boolean };
    const result = await this.invokeFunction<Status>('generate-images', { ...base, summaryOnly: true });
    // Older deployments return the image bytes in this first response.
    if (!result.summaryOnly || result.jobStatus !== 'done') return result;
    const items: ImageJobItem[] = [];
    for (const item of result.items) {
      if (item.status !== 'done') { items.push(item); continue; }
      const full = await this.invokeFunction<Status>('generate-images', { ...base, itemKey: item.key });
      const matched = full.items.find(candidate => candidate.key === item.key);
      if (!matched?.url) throw new Error('A finished picture could not be downloaded. Resume the same job to try again.');
      items.push(matched);
    }
    return { ...result, items };
  }

  // Re-run the image QA gate over existing images (no generation, no usage).
  async reviewImages(
    items: { url: string; label: string; brief?: string; config?: ImageConfig; reference?: string }[]
  ): Promise<{ reviews: { label: string; pass: boolean; issues: string[]; skipped?: boolean }[] }> {
    return this.invokeFunction('generate-images', { reviewImages: items });
  }

  async exportPDF(
    config: StoryConfig,
    pages: StoryPage[],
    storyId: string,
    includeBleed: boolean = true,
    coverImage?: string
  ): Promise<ExportResponse> {
    return this.invokeFunction<ExportResponse>('export-pdf', exportRequestBody(config, pages, storyId, includeBleed, coverImage));
  }

  // Order the printed book for a paid, exported book. The server uses the
  // stored print PDF and requires the print payment; retries are safe (one
  // payment buys exactly one order).
  async createPrintOrder(storyId: string, address: ShippingAddress): Promise<PrintOrderResponse> {
    return this.invokeFunction<PrintOrderResponse>('create-print-order', { storyId, address });
  }

  // Mock data for development
  async getMockStory(): Promise<{ config: StoryConfig; outline: StoryOutline; pages: StoryPage[] }> {
    // Return a sample story for testing
    const config: StoryConfig = {
      children: ['Emma', 'Sam'],
      storyType: 'Adventure',
      themePreset: 'Calm pastels',
      themeCustom: null,
      palette: ['#FFB5A7', '#F8CD07', '#A8E6CF', '#DDA0DD'],
      characters: ['Dog', 'Dragon'],
      setting: 'Forest',
      educationalFocus: 'kindness',
      readingLevel: 'Early 4–5',
      lengthPages: 10,
      narrationStyle: 'Simple prose',
      personal: {
        town: 'Brighton',
        favouriteToy: 'teddy bear',
        favouriteColour: 'blue',
        pets: 'cat named Whiskers',
      },
      contentSafety: true,
      imageStyle: 'Picture-book',
      formatMode: 'manual',
      pageSize: 'A5 portrait',
      pageLayout: 'split',
      formatReason: null,
      imageSeed: 12345,
    };

    return new Promise(resolve => {
      setTimeout(() => {
        resolve({
          config,
          outline: { pages: [] },
          pages: [],
        });
      }, 1000);
    });
  }
}

export const api = new APIClient();
