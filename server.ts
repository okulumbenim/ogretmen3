import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface LessonNoteRequestBody {
  topicTitle?: string;
  unitTitle?: string;
  gradeLevel?: string;
  subject?: string;
  objectives?: string;
  customFocus?: string;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/lesson-notes', async (req, res) => {
    try {
      const body = (req.body || {}) as LessonNoteRequestBody;
      const topicTitle = (body.topicTitle || '').trim();
      const unitTitle = (body.unitTitle || '').trim();
      const gradeLevel = (body.gradeLevel || '').trim();
      const subject = (body.subject || '').trim();
      const objectives = (body.objectives || '').trim();
      const customFocus = (body.customFocus || '').trim();

      if (!topicTitle) {
        res.status(400).json({ error: 'Konu başlığı gerekli.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Yapay zeka servisi şu anda yapılandırılmamış (GEMINI_API_KEY eksik). Kendi ders içeriğinizi ekleyebilir veya Settings > Secrets panelinden anahtarı tanımlayabilirsiniz.',
        });
        return;
      }

      const prompt = [
        `Ders: ${subject || 'Genel'}`,
        `Sınıf Düzeyi: ${gradeLevel || 'Lise / Ortaokul'}`,
        `Ünite: ${unitTitle || 'Belirtilmedi'}`,
        `Günün Konusu: ${topicTitle}`,
        objectives ? `Kazanımlar: ${objectives}` : '',
        customFocus ? `Öğretmen Vurgusu / Özel İstek: ${customFocus}` : '',
        '',
        'Bu ders konusu için sınıfta akıllı tahtada veya öğrenci cihazlarında paylaşılabilecek net, pedagojik açıdan güçlü, sade Türkçe ders notları hazırla.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Sen deneyimli bir Türk eğitimci ve müfredat tasarımcısısın. Öğretmenin derste hemen kullanabileceği, net alt başlıklara ayrılmış, gereksiz süsten uzak, anlaşılır Türkçe ders notları üret. Çıktıyı belirtilen JSON şemasında ver.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              markdownNotes: {
                type: Type.STRING,
                description:
                  'Markdown formatında (## başlıklar ve madde işaretleri ile) yapılandırılmış ders notu: Konu Özeti, Anahtar Kavramlar, Örnek ve Açıklamalar, Sınıf İçi Mini Etkinlik.',
              },
              suggestedQuestion: {
                type: Type.STRING,
                description:
                  'Öğrencilerin karekod ile canlı etkinlikte cevaplayabileceği kısa, düşündürücü 1 ders sorusu.',
              },
            },
            required: ['markdownNotes', 'suggestedQuestion'],
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Yapay zekadan boş yanıt alındı.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        markdownNotes?: string;
        suggestedQuestion?: string;
      };

      res.json({
        markdownNotes: parsed.markdownNotes || '',
        suggestedQuestion: parsed.suggestedQuestion || '',
      });
    } catch (err) {
      console.error('Lesson note generation error:', err);
      const message =
        err instanceof Error ? err.message : 'Ders notu oluşturulurken beklenmeyen bir hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isProduction =
    (process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start') &&
    fs.existsSync(distIndex);

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DersPusula server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
