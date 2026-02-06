import type { ZaiOCRRequest, ZaiOCRResponse } from '@/types';

const ZAI_API_URL = 'https://api.z.ai/api/paas/v4/layout_parsing';

/**
 * Parse a receipt image using Z.ai GLM-OCR
 * @param imageUrl - URL of the receipt image
 * @returns Extracted total amount in cents, or null if not found
 */
export async function parseReceiptFromUrl(imageUrl: string): Promise<number | null> {
  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    console.error('ZAI_API_KEY is not set');
    return null;
  }

  try {
    const requestBody: ZaiOCRRequest = {
      model: 'glm-ocr',
      image_url: imageUrl,
      return_markdown: true,
    };

    const response = await fetch(ZAI_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      console.error('Z.ai API error:', response.status, response.statusText);
      if (response.status === 429) {
        throw new Error('Đã vượt quá giới hạn yêu cầu Z.ai API. Vui lòng đợi một chút và thử lại.');
      }
      return null;
    }

    const data: ZaiOCRResponse = await response.json();

    if (data.code !== 0) {
      console.error('Z.ai API error:', data.msg);
      return null;
    }

    const markdown = data.result?.markdown || '';
    return extractAmountFromText(markdown);
  } catch (error) {
    console.error('Error calling Z.ai API:', error);
    return null;
  }
}

/**
 * Parse a receipt image from base64 data using Z.ai GLM-OCR
 * @param base64Data - Base64 encoded image data (without data:image/...;base64, prefix)
 * @returns Extracted total amount in cents, or null if not found
 */
export async function parseReceiptFromBase64(base64Data: string): Promise<number | null> {
  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    console.error('ZAI_API_KEY is not set');
    return null;
  }

  try {
    const requestBody: ZaiOCRRequest = {
      model: 'glm-ocr',
      image_base64: base64Data,
      return_markdown: true,
    };

    const response = await fetch(ZAI_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      console.error('Z.ai API error:', response.status, response.statusText);
      if (response.status === 429) {
        throw new Error('Đã vượt quá giới hạn yêu cầu Z.ai API. Vui lòng đợi một chút và thử lại.');
      }
      return null;
    }

    const data: ZaiOCRResponse = await response.json();

    if (data.code !== 0) {
      console.error('Z.ai API error:', data.msg);
      return null;
    }

    const markdown = data.result?.markdown || '';
    return extractAmountFromText(markdown);
  } catch (error) {
    console.error('Error calling Z.ai API:', error);
    return null;
  }
}

/**
 * Extract total amount from OCR text
 * Looks for patterns like:
 * - "Total: $15.50"
 * - "$15.50"
 * - "15.50"
 * - "Total 15.50"
 */
function extractAmountFromText(text: string): number | null {
  // Common patterns for receipt totals
  const patterns = [
    /(?:total|sum|amount|grand total)[\s:]*[$€£]?\s*([0-9]+\.?[0-9]*)/i,
    /[$€£]([0-9]+\.[0-9]{2})/,
    /^\s*([0-9]+\.[0-9]{2})\s*$/m,
    /(?:合计|总计|总金额)[\s:]*￥?\s*([0-9]+\.?[0-9]*)/,
    /￥([0-9]+\.[0-9]{2})/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const amount = parseFloat(match[1]);
      if (!isNaN(amount) && amount > 0 && amount < 10000) {
        // Convert to cents
        return Math.round(amount * 100);
      }
    }
  }

  // If no pattern matched, try to find any number that looks like a price
  const priceMatch = text.match(/([0-9]+\.[0-9]{2})/);
  if (priceMatch && priceMatch[1]) {
    const amount = parseFloat(priceMatch[1]);
    if (!isNaN(amount) && amount > 0 && amount < 10000) {
      return Math.round(amount * 100);
    }
  }

  return null;
}

/**
 * Convert a file to base64
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data:image/...;base64, prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Validate if a string is a valid URL
 */
export function isValidUrl(str: string): boolean {
  try {
    new URL(str);
    return true;
  } catch {
    return false;
  }
}
