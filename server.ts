import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 加载环境变量
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

// DeepSeek API 配置（OpenAI 兼容接口）
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

console.log('🔑 DeepSeek API Key 状态:', DEEPSEEK_API_KEY ? '✅ 已配置' : '❌ 未配置');

// 确保目录存在
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// DeepSeek 是否可用
const aiConfigured = !!DEEPSEEK_API_KEY;
if (aiConfigured) {
  console.log(`✅ DeepSeek API 已就绪（模型: ${DEEPSEEK_MODEL}）`);
} else {
  console.warn('⚠️ DEEPSEEK_API_KEY 未设置，将使用本地降级分析模式');
}

// 调用 DeepSeek Chat API（OpenAI 兼容）
async function callDeepSeek(messages: Array<{ role: string; content: string }>, jsonMode = false) {
  const body: any = {
    model: DEEPSEEK_MODEL,
    messages,
    temperature: 0.3,
    stream: false,
  };
  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`DeepSeek API 错误 (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// 从 AI 返回文本中稳健地解析出 JSON 对象
function parseJsonFromText(raw: string): any {
  let cleaned = (raw ?? '').trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    cleaned = cleaned.slice(startIdx, endIdx + 1);
  }
  return JSON.parse(cleaned || '{}');
}

// 加载 pdf-parse
let pdfParse: any = null;
async function loadPdfParse() {
  try {
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    pdfParse = require('pdf-parse');
    console.log('✅ pdf-parse 加载成功');
    return true;
  } catch (e) {
    console.error('❌ pdf-parse 加载失败:', e);
    return false;
  }
}

// 辅助函数：重复字符串
function repeatString(str: string, count: number): string {
  return Array(count + 1).join(str);
}

// PDF 解析函数
async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
  if (!pdfParse) {
    throw new Error('pdf-parse 未加载');
  }

  console.log('📖 解析 PDF...');
  const pdfData = await pdfParse(pdfBuffer);
  const text = pdfData.text;

  if (!text || text.trim().length === 0) {
    throw new Error('PDF 中未提取到文字');
  }

  console.log(`✅ 解析成功，文本长度: ${text.length}`);
  return text;
}

// 生成分析结果
function generateAnalysisFromResume(resumeText: string, company: string) {
  const hasHR = resumeText.includes('人力资源') || resumeText.includes('HR') || resumeText.includes('人力');
  const hasIntern = resumeText.includes('实习') || resumeText.includes('实习生');
  const hasAI = resumeText.includes('AI') || resumeText.includes('人工智能');
  const hasEnglish = resumeText.includes('CET6') || resumeText.includes('英语');
  const hasPrize = resumeText.includes('奖');
  const hasStudent = resumeText.includes('学生会') || resumeText.includes('干部');

  const strengths = [];
  if (hasHR) strengths.push('人力资源管理专业背景');
  if (hasIntern) strengths.push('有相关实习经验');
  if (hasAI) strengths.push('对 AI 行业有了解');
  if (hasEnglish) strengths.push('英语能力较好 (CET6)');
  if (hasPrize) strengths.push('有竞赛获奖经历');
  if (hasStudent) strengths.push('有学生干部经历');
  strengths.push('学习能力强', '适应能力好');

  const weaknesses = [];
  if (!hasIntern) weaknesses.push('缺乏相关实习经验');
  if (!hasPrize) weaknesses.push('缺乏竞赛成果');
  weaknesses.push('项目经历需要深化');

  let score = 50;
  if (hasHR) score += 15;
  if (hasIntern) score += 15;
  if (hasAI) score += 5;
  if (hasEnglish) score += 5;
  if (hasPrize) score += 5;
  if (hasStudent) score += 5;

  return {
    matchingScore: Math.min(95, score),
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 3),
    suggestedInterviewQuestions: [
      '请分享你在猎头实习中遇到的最大挑战及如何解决的？',
      '你对 AI 行业的人才招聘有什么独特见解？',
      '如果候选人拒绝 offer，你会怎么处理？',
      '请举例说明你如何通过数据分析优化招聘流程？'
    ],
    overallVerdict: `候选人专业背景${hasHR ? '匹配' : '相关'}，${hasIntern ? '有' : '无'}相关实习经验。建议进入面试环节进一步考察实际能力。`
  };
}

async function startServer() {
  // 先加载 pdf-parse
  await loadPdfParse();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  app.use(express.json());

  // 简单 CORS（允许 Vite dev server 跨域访问，生产可收紧来源）
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // API 健康检查
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      aiConfigured,
      model: DEEPSEEK_MODEL,
      pdfParseLoaded: !!pdfParse
    });
  });

  // 简历分析接口
  app.post('/api/analyze', upload.single('resume'), async (req, res) => {
    const startTime = Date.now();

    try {
      const { company, jd } = req.body;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ error: '请上传简历文件' });
      }

      if (!company || !jd) {
        return res.status(400).json({ error: '请填写公司名称和职位描述' });
      }

      console.log(`\n${repeatString('=', 60)}`);
      console.log(`📄 开始分析简历，公司: ${company}`);
      console.log(`📝 文件名: ${file.originalname}`);
      console.log(`📝 文件大小: ${(file.size / 1024).toFixed(2)} KB`);

      // 提取 PDF 文本
      let resumeText = '';
      try {
        if (!pdfParse) {
          throw new Error('pdf-parse 未加载，请检查安装');
        }

        console.log('🔍 开始解析 PDF...');
        resumeText = await extractTextFromPDF(file.buffer);

        console.log(`✅ PDF 解析成功！耗时: ${Math.round((Date.now() - startTime) / 1000)}秒`);
        console.log(`📝 文本长度: ${resumeText.length} 字符`);
        console.log(`📝 文本预览:\n${resumeText.substring(0, 500)}...`);

      } catch (pdfError: any) {
        console.error('❌ PDF 解析错误:', pdfError.message);
        return res.status(400).json({
          error: 'PDF 解析失败',
          details: pdfError.message
        });
      }

      const truncatedResume = resumeText.substring(0, 8000);
      const truncatedJd = jd.substring(0, 4000);

      // 如果没有 AI Key，返回本地分析
      if (!aiConfigured) {
        console.log('⚠️ 使用本地分析模式');
        const localAnalysis = generateAnalysisFromResume(resumeText, company);
        return res.json({ ...localAnalysis, _resumeText: resumeText });
      }

      // 构建分析 prompt
      const prompt = `
        你是一位专业的招聘经理，正在为 ${company} 公司面试 HR/招聘岗位的候选人。
        
        职位描述:
        ${truncatedJd}
        
        候选人简历:
        ${truncatedResume}
        
        请对候选人进行专业评估，返回 JSON 格式，不要有其他文字：
        {
          "matchingScore": 匹配度分数 0-100,
          "strengths": ["优势1", "优势2", "优势3"],
          "weaknesses": ["待改进1", "待改进2"],
          "suggestedInterviewQuestions": ["面试问题1", "问题2", "问题3"],
          "overallVerdict": "综合评价"
        }
      `;

      console.log('🤖 调用 DeepSeek API...');

      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('API 请求超时')), 60000);
        });

        const apiPromise = callDeepSeek(
          [
            { role: 'system', content: '你是资深招聘经理，只输出符合要求的 JSON，不要输出任何多余文字。' },
            { role: 'user', content: prompt },
          ],
          true
        );

        const raw = await Promise.race([apiPromise, timeoutPromise]);

        const analysisResult = parseJsonFromText(raw);
        if (typeof analysisResult.matchingScore !== 'number') {
          throw new Error('AI 返回格式异常，缺少 matchingScore');
        }
        console.log(`✅ 分析完成，匹配度: ${analysisResult.matchingScore}%`);
        console.log(repeatString('=', 60));
        res.json({ ...analysisResult, _resumeText: resumeText });

      } catch (apiError: any) {
        console.error('DeepSeek 调用失败:', apiError.message);
        console.log('⚠️ 降级到本地分析');
        const fallbackAnalysis = generateAnalysisFromResume(resumeText, company);
        res.json({ ...fallbackAnalysis, _resumeText: resumeText });
      }

    } catch (error: any) {
      console.error('❌ 分析错误:', error.message);
      res.status(500).json({ error: '分析失败: ' + error.message });
    }
  });

  // 模拟面试对话接口（聊天式追问，带上下文）
  app.post('/api/interview', async (req, res) => {
    try {
      const { messages } = req.body;
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: '缺少对话消息' });
      }

      if (!aiConfigured) {
        // 降级：本地生成一个通用追问
        const lastUser = [...messages].reverse().find((m) => m.role === 'user');
        return res.json({
          reply: '请更具体地描述你在其中的具体职责、采取的行动和最终结果（最好能用 STAR 法则：情境-任务-行动-结果）。',
          context: lastUser?.content ?? '',
        });
      }

      const system = `你是一位犀利、专业且略显苛刻的面试官，正在对候选人进行一场模拟面试。
你的目标不是安慰候选人，而是像真实高压面试一样，通过连续追问挖掘候选人简历与能力中的真实水平、水分和短板。
规则：
1. 每次只提一个具体、有深度的问题，不要一次问多个。
2. 要结合候选人上一轮的回答进行追问，体现逻辑连贯性。
3. 若候选人回答空泛、夸大或回避，直接指出并要求给出具体数据或例子。
4. 问题控制在 2-3 句话以内，语气专业但不刻薄。
5. 直接输出问题本身，不要输出任何解释、序号或前缀。`;

      const apiMessages = [{ role: 'system', content: system }, ...messages];
      const reply = await callDeepSeek(apiMessages);

      res.json({ reply: reply || '请详细说明你的做法。' });
    } catch (error: any) {
      res.status(500).json({ error: '面试服务异常: ' + error.message });
    }
  });

  // 公司情报接口
  app.post('/api/intel', async (req, res) => {
    try {
      const { company, jd } = req.body;
      if (!company) {
        return res.status(400).json({ error: '缺少公司名称' });
      }

      if (!aiConfigured) {
        return res.json({
          overview: `${company} 是一家业内知名企业，具体业务与文化建议结合官方渠道进一步了解。`,
          culture: '注重结果导向与团队协作。',
          focusPoints: ['业务理解', '岗位匹配', '文化契合'],
        });
      }

      const content = await callDeepSeek(
        [
          {
            role: 'system',
            content: '你是资深求职情报分析员。只输出 JSON，不要多余文字。',
          },
          {
            role: 'user',
            content: `请针对目标公司「${company}」及以下岗位描述，生成面试前的情报简报。\n岗位描述：${(jd || '').slice(0, 2000)}\n\n返回 JSON：{"overview":"公司一句话概述","culture":"企业文化特点","focusPoints":["面试重点1","重点2","重点3"],"risks":["风险或注意点1","2"]}`,
          },
        ],
        true
      );

      res.json(parseJsonFromText(content));
    } catch (error: any) {
      res.status(500).json({ error: '情报获取失败: ' + error.message });
    }
  });

  // 能力差距图谱 + Offer 概率接口
  app.post('/api/gapmap', async (req, res) => {
    try {
      const { resumeText, jd, company } = req.body;
      if (!resumeText || !jd) {
        return res.status(400).json({ error: '缺少简历或岗位描述' });
      }

      const truncatedResume = (resumeText as string).slice(0, 6000);
      const truncatedJd = (jd as string).slice(0, 3000);

      if (!aiConfigured) {
        return res.json({
          offerProbability: 42,
          dimensions: [
            { name: '专业技能', score: 60 },
            { name: '项目经验', score: 45 },
            { name: '沟通表达', score: 70 },
            { name: '岗位匹配', score: 50 },
            { name: '学习能力', score: 75 },
            { name: '行业认知', score: 40 },
          ],
          fatalProblems: [
            { title: '缺乏可量化的项目成果', detail: '简历中缺少用数据支撑的结果，面试官难以评估真实贡献。' },
            { title: '岗位核心技能覆盖不足', detail: '与 JD 要求的关键能力存在差距，建议针对性补充。' },
          ],
          actionPlan: ['用 STAR 法则重写 2-3 段项目经历并量化结果', '针对 JD 关键词补齐 1-2 项技能或项目', '准备 3 个体现岗位核心能力的案例'],
        });
      }

      const content = await callDeepSeek(
        [
          {
            role: 'system',
            content: '你是资深招聘专家。只输出 JSON，不要多余文字。',
          },
          {
            role: 'user',
            content: `请根据候选人与目标岗位，评估其拿到 Offer 的概率并给出能力差距分析。\n目标公司：${company || '未知'}\n\n职位描述：\n${truncatedJd}\n\n候选人简历：\n${truncatedResume}\n\n返回 JSON：{"offerProbability": 0-100 整数,"dimensions":[{"name":"维度名","score":0-100 整数}...5-6个],"fatalProblems":[{"title":"关键短板标题","detail":"具体说明"}...2-3个],"actionPlan":["可执行改进步骤"...3-5个]}`,
          },
        ],
        true
      );

      const result = parseJsonFromText(content);
      if (!Array.isArray(result.dimensions)) {
        throw new Error('AI 返回格式异常');
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: '能力分析失败: ' + error.message });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n${repeatString('=', 60)}`);
    console.log(`🚀 服务器运行在: http://localhost:${PORT}`);
    console.log(`🌐 打开浏览器访问: http://localhost:${PORT}`);
    console.log(`📊 API: http://localhost:${PORT}/api/health`);
    console.log(`\n状态:`);
    console.log(`   DeepSeek: ${aiConfigured ? `✅ 已配置（${DEEPSEEK_MODEL}）` : '⚠️ 模拟模式'}`);
    console.log(`   PDF解析: ${pdfParse ? '✅ 已加载' : '❌ 未加载'}`);
    console.log(`${repeatString('=', 60)}\n`);
  });
}

startServer().catch(console.error);