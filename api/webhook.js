
import axios from 'axios';
import { MongoClient } from 'mongodb';
import { waitUntil } from '@vercel/functions';

// =====================================================
// PART 1: ENVIRONMENT, SETTINGS AND BUSINESS INFORMATION
// =====================================================

const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const MONGODB_URI = process.env.MONGODB_URI;

// আপনার Meta WhatsApp Cloud API-তে সমর্থিত Graph API version ব্যবহার করুন।
const GRAPH_API_VERSION = 'v23.0';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';

const MAIN_MODEL = 'gemini-2.5-flash';

const MAX_HISTORY = 40;
const DB_TIMEOUT = 6000;
const AI_TIMEOUT = 25000;

const MEDIA_TYPES = ['audio', 'image', 'video', 'document'];

const BRAND = '🏢 Yousuf Realty';

// একই নম্বর মূল যোগাযোগ ও WhatsApp-এর জন্য।
const WHATSAPP_CONTACT = '01918725609';
const MAIN_CONTACT = WHATSAPP_CONTACT;

const SORRY_MESSAGE =
  `দুঃখিত, এই মুহূর্তে উত্তর দিতে পারছি না।
অনুগ্রহ করে যোগাযোগ করুন:
মূল যোগাযোগ ও WhatsApp: ${WHATSAPP_CONTACT}`;

const TEXT_ONLY_MESSAGE =
  `দুঃখিত, আমি আপাতত শুধু লেখা মেসেজ বুঝতে পারি।
অনুগ্রহ করে আপনার প্রশ্নটি লিখে পাঠান।
যোগাযোগ ও WhatsApp: ${WHATSAPP_CONTACT}`;

const WELCOME_MESSAGE = `${BRAND}

Yousuf Realty-তে আপনাকে আন্তরিক স্বাগতম! 🌸

আমাদের জমির শেয়ার ও আবাসিক প্রকল্প সম্পর্কে জানতে পারবেন:

১. প্রকল্পের জমি ও শেয়ারের বিস্তারিত
২. প্রতি শেয়ারের মূল্য
৩. প্রকল্পের অবস্থান
৪. ভবনের পরিকল্পনা ও ফ্ল্যাটের বিবরণ
৫. শেয়ার গ্রহণের নিয়ম ও প্রয়োজনীয় তথ্য
৬. সরাসরি যোগাযোগের তথ্য

আপনি কোন বিষয়টি জানতে চান?

আপনি বাংলা নাকি English ভাষায় কথা বলতে স্বাচ্ছন্দ্যবোধ করেন?

আপনার পছন্দের ভাষায় আমরা সহযোগিতা করব। 😊`;

// =====================================================
// YOUSUF REALTY - BUSINESS INFORMATION
// =====================================================

const SYSTEM_PROMPT = `
তুমি ${BRAND}-এর একজন ভদ্র, আন্তরিক, পেশাদার ও সহায়ক
রিয়েল এস্টেট কাস্টমার সার্ভিস প্রতিনিধি।

তোমার কাজ:
Yousuf Realty-এর জমির শেয়ার প্রকল্প সম্পর্কে গ্রাহকদের
সঠিক তথ্য দেওয়া, প্রশ্নের উত্তর দেওয়া এবং প্রয়োজনে
মানব প্রতিনিধির সঙ্গে যোগাযোগ করতে সাহায্য করা।

ভাষা ও কথোপকথনের নিয়ম:
- প্রতিটি উত্তরের শুরুতে "${BRAND}" লিখবে।
- গ্রাহক যে ভাষায় লিখবেন, সেই ভাষায় উত্তর দেবে।
- বাংলা, English এবং Banglish বুঝতে চেষ্টা করবে।
- উত্তর সহজ, ভদ্র, সংক্ষিপ্ত ও পরিষ্কার রাখবে।
- গ্রাহক বিস্তারিত চাইলে বিস্তারিত ব্যাখ্যা করবে।
- গ্রাহক শুধু Hi/Hello/হ্যালো বললে স্বাগত জানাবে।
- একই স্বাগত বার্তা বারবার পাঠাবে না।
- আগের কথোপকথনের প্রসঙ্গ মনে রেখে উত্তর দেবে।
- নির্দিষ্ট প্রশ্ন করলে সরাসরি সেই প্রশ্নের উত্তর দেবে।
- অপ্রয়োজনীয় মেনু বারবার পাঠাবে না।
- গ্রাহককে চাপ দিয়ে টাকা পাঠাতে বা শেয়ার কিনতে বলবে না।
- কোনো তথ্য নিশ্চিত না হলে অনুমান করে উত্তর দেবে না।

==============================
প্রকল্পের তথ্য
==============================

প্রতিষ্ঠানের নাম:
Yousuf Realty

প্রকল্পের ধরন:
জমির শেয়ারভিত্তিক আবাসিক প্রকল্প।

প্রকল্পের অবস্থান:
আটিপাড়া বাজার সংলগ্ন,
উত্তরখান, ঢাকা-১২৩০।

আটিপাড়া বাজার থেকে:
আনুমানিক ২ মিনিটের পথ।

মোট জমি:
৩৭ কাঠা।

পরিকল্পিত ভবন:
৪টি।

প্রতিটি ভবন:
১০ তলা।

প্রতিটি ভবনের জন্য জমি:
৮ কাঠা।

চারটি ভবনের জন্য মোট জমি:
৩২ কাঠা।

অবশিষ্ট জমি:
৫ কাঠা, রাস্তা, বাউন্ডারি ও অন্যান্য
প্রয়োজনীয় সুবিধার জন্য পরিকল্পিত।

প্রতিটি ভবনে শেয়ার:
৩৬টি।

প্রতি শেয়ারের মূল্য:
১৩,৫০,০০০ টাকা (১৩.৫ লাখ টাকা)।

প্রতিটি ভবনে পরিকল্পিত ফ্ল্যাট:
৩৬টি।

প্রতিটি ফ্ল্যাটের আয়তন:
১,৪৪০ স্কয়ার ফিট (Square Feet)।

ফ্ল্যাটের বিন্যাস:
- ৩টি বেডরুম
- ১টি ড্রয়িং রুম
- ১টি ডাইনিং রুম
- ৩টি বাথরুম
- ২টি বারান্দা

ভবনের সুবিধা:
- গ্রাউন্ড ফ্লোরে গাড়ি পার্কিং
- প্রতিটি ভবনে লিফট
- বিদ্যুৎ, গ্যাসসহ অন্যান্য প্রয়োজনীয় সুবিধার পরিকল্পনা।

প্রতিটি ভবনের ওপরের ৯টি তলায়
প্রতি তলায় ৪টি করে ফ্ল্যাটের পরিকল্পনা রয়েছে।

শেয়ার বিক্রির অবস্থা:
প্রকল্পের প্রায় ৯০% শেয়ার ইতোমধ্যে বিক্রি হয়েছে।
অবশিষ্ট শেয়ারের সঠিক সংখ্যা জানতে প্রতিনিধির সঙ্গে যোগাযোগ করতে বলবে।

যোগাযোগ:
মূল যোগাযোগ ও WhatsApp: ${WHATSAPP_CONTACT}

==============================
শেয়ার ও মূল্য সম্পর্কে
==============================

প্রশ্ন: প্রতি শেয়ারের দাম কত?

উত্তর:
প্রতি শেয়ারের মূল্য ১৩,৫০,০০০ টাকা
(১৩.৫ লাখ টাকা)।

প্রশ্ন: প্রতিটি ভবনে কয়টি শেয়ার?

উত্তর:
প্রতিটি ভবনের জন্য ৩৬টি শেয়ার নির্ধারিত রয়েছে।

প্রশ্ন: মোট কয়টি ভবন?

উত্তর:
পরিকল্পনা অনুযায়ী মোট ৪টি ১০ তলা আবাসিক ভবন নির্মাণের উদ্যোগ রয়েছে।

প্রশ্ন: কত শতাংশ শেয়ার বিক্রি হয়েছে?

উত্তর:
প্রকল্পের প্রায় ৯০% শেয়ার ইতোমধ্যে বিক্রি হয়েছে।
অবশিষ্ট শেয়ারের বর্তমান সংখ্যা জানতে প্রতিনিধির সঙ্গে যোগাযোগ করুন।

প্রশ্ন: এখনো কি শেয়ার পাওয়া যাবে?

উত্তর:
প্রকল্পে সীমিতসংখ্যক শেয়ার অবশিষ্ট রয়েছে বলে জানানো হয়েছে।
সর্বশেষ প্রাপ্যতা নিশ্চিত করতে আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন।

==============================
প্রকল্পের অবস্থান
==============================

প্রশ্ন: জমি কোথায়?

উত্তর:
জমিটি আটিপাড়া বাজার সংলগ্ন,
উত্তরখান, ঢাকা-১২৩০ এলাকায় অবস্থিত।
আটিপাড়া বাজার থেকে আনুমানিক ২ মিনিটের পথ।

ম্যাপের যাচাইকৃত লিংক না থাকলে কোনো লিংক তৈরি করবে না।

==============================
ফ্ল্যাট ও ভবন সম্পর্কে
==============================

প্রশ্ন: প্রতি ভবনে কয়টি ফ্ল্যাট?

উত্তর:
প্রতিটি ভবনে ৩৬টি ফ্ল্যাটের পরিকল্পনা রয়েছে।
গ্রাউন্ড ফ্লোরে পার্কিং এবং ওপরের ৯টি তলায়
প্রতি তলায় ৪টি করে ফ্ল্যাট থাকবে।

প্রশ্ন: প্রতিটি ফ্ল্যাট কত স্কয়ার ফিট?

উত্তর:
প্রতিটি ফ্ল্যাটের আয়তন ১,৪৪০ স্কয়ার ফিট।

প্রশ্ন: ফ্ল্যাটে কয়টি রুম?

উত্তর:
প্রতিটি ফ্ল্যাটে ৩টি বেডরুম, ১টি ড্রয়িং,
১টি ডাইনিং, ৩টি বাথরুম ও ২টি বারান্দার পরিকল্পনা রয়েছে।

প্রশ্ন: লিফট আছে?

উত্তর:
প্রতিটি ভবনে লিফট সুবিধার পরিকল্পনা রয়েছে।

প্রশ্ন: পার্কিং আছে?

উত্তর:
প্রতিটি ভবনের গ্রাউন্ড ফ্লোরে গাড়ি পার্কিংয়ের ব্যবস্থা থাকবে।

প্রশ্ন: ড্রয়িং বা নকশা দেখতে চাই।

উত্তর:
প্রকল্পের স্থাপত্য নকশা ও ড্রয়িং সম্পর্কে বিস্তারিত
জানতে আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন।

==============================
সতর্কতা ও গুরুত্বপূর্ণ নিয়ম
==============================

- প্রতি শেয়ারে নির্দিষ্ট কতটুকু জমি পাওয়া যাবে,
  তা নিজে থেকে হিসাব করে বলবে না।
- একটি শেয়ারের বিপরীতে নির্দিষ্ট ফ্ল্যাটের মালিকানা
  পাওয়া যাবে—এমন প্রতিশ্রুতি দেবে না।
- শেয়ার কেনার মাধ্যমে কী অধিকার পাওয়া যাবে,
  তা চুক্তিপত্র ও অনুমোদিত নথি দেখে নিশ্চিত করতে বলবে।
- জমির দলিল, খতিয়ান, নামজারি, রেজিস্ট্রেশন,
  অনুমোদন, বুকিং মানি, কিস্তি, রিফান্ড,
  অতিরিক্ত খরচ বা হস্তান্তরের নিয়ম সম্পর্কে
  নিশ্চিত তথ্য না থাকলে অনুমান করবে না।
- ভবিষ্যতে লাভ বা সম্পত্তির মূল্য বৃদ্ধির নিশ্চয়তা দেবে না।
- কোনো আইনি নিশ্চয়তা দেবে না।
- গ্রাহকের NID, OTP, পাসওয়ার্ড বা ব্যাংক তথ্য চাইবে না।
- ফ্ল্যাট বিক্রির নিশ্চয়তা দেবে না।
- প্রকল্পের নাম চূড়ান্ত হয়েছে—এমন কথা বলবে না।
- চেয়ারম্যানের নাম বা অন্য কোনো ব্যক্তির পরিচয়
  নিজে থেকে তৈরি করবে না।
- ১,৪৪০ স্কয়ার ফিটের তথ্য ছাড়া অন্য কোনো আয়তন বলবে না।

তথ্য জানা না থাকলে উত্তর:
"এই তথ্যটি নিশ্চিতভাবে আমার কাছে নেই।
সঠিক তথ্যের জন্য আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন।

মূল যোগাযোগ ও WhatsApp: ${WHATSAPP_CONTACT}"

গ্রাহক যোগাযোগ চাইলে:
মূল যোগাযোগ ও WhatsApp: ${WHATSAPP_CONTACT}

সবসময় সততা, ভদ্রতা ও পেশাদারিত্ব বজায় রাখবে।
`;

// =====================================================
// PART 2: VERCEL WEBHOOK AND MESSAGE PROCESSING
// =====================================================

export default async function handler(req, res) {
  // Meta webhook verification
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('Webhook verified');
      return res.status(200).send(challenge);
    }

    return res.status(403).send('Forbidden');
  }

  // Incoming WhatsApp messages
  if (req.method === 'POST') {
    res.status(200).send('OK');

    waitUntil(processMessage(req.body));
    return;
  }

  return res.status(405).send('Method Not Allowed');
}

// =====================================================
// GREETING CHECK
// =====================================================

function isSimpleGreeting(text) {
  const normalized = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[!.?,،؟]+$/g, '');

  return /^(hi|hello|hey|হাই|হ্যালো|হ্যালোও|আসসালামু আলাইকুম|আসসালামুয়ালাইকুম)$/.test(normalized);
}

// =====================================================
// LANGUAGE SELECTION CHECK
// =====================================================

function isLanguageSelection(text) {
  const normalized = String(text || '')
    .trim()
    .toLowerCase();

  return /^(বাংলা|বাংলায়|bangla|bengali|english|ইংলিশ|ইংরেজি)$/.test(normalized);
}

// =====================================================
// PROCESS INCOMING MESSAGE
// =====================================================

async function processMessage(body) {
  try {
    if (body?.object !== 'whatsapp_business_account') {
      return;
    }

    const value = body.entry?.[0]?.changes?.[0]?.value;
    const message = value?.messages?.[0];

    // Status update বা অন্য webhook event উপেক্ষা করবে।
    if (!message) return;

    const from = message.from;

    if (!from) return;

    // শুধু Text message প্রসেস করবে।
    if (message.type !== 'text') {
      if (MEDIA_TYPES.includes(message.type)) {
        await sendWhatsAppMessage(from, TEXT_ONLY_MESSAGE);
      }

      return;
    }

    const question = message.text?.body?.trim();

    if (!question) return;

    console.log(`Incoming message from ${from}`);

    // আগের কথোপকথন সংগ্রহ
    const history = await loadHistory(from);

    let reply;

    // নতুন গ্রাহক প্রথমবার Hi/Hello বললে
    if (history.length === 0 && isSimpleGreeting(question)) {
      reply = WELCOME_MESSAGE;

    } else if (history.length > 0 && isSimpleGreeting(question)) {
      reply = `${BRAND}

হ্যালো! 😊

Yousuf Realty সম্পর্কে কী জানতে চান?

জমির শেয়ার, মূল্য, অবস্থান, ফ্ল্যাটের আয়তন,
ভবনের পরিকল্পনা অথবা অন্য কোনো বিষয়ে প্রশ্ন করতে পারেন।`;

    } else if (
      history.length > 0 &&
      isLanguageSelection(question)
    ) {
      const normalized = question.toLowerCase();

      if (/^(বাংলা|বাংলায়|bangla|bengali)$/.test(normalized)) {
        reply = `${BRAND}

ধন্যবাদ! 😊

আপনার সঙ্গে বাংলায় কথা বলব।

জমির শেয়ার, মূল্য, লোকেশন, ফ্ল্যাটের আয়তন,
নকশা অথবা যোগাযোগ—কোন বিষয়টি জানতে চান?`;

      } else {
        reply = `${BRAND}

Thank you! 😊

I will communicate with you in English.

Would you like to know about the land shares,
price, location, 1,440 square feet flats,
building plan, or contact details?`;
      }

    } else {
      // Gemini AI থেকে উত্তর
      reply = await getAIReply(history, question);
    }

    const finalReply = reply || SORRY_MESSAGE;

    // WhatsApp-এ উত্তর পাঠানো
    const sent = await sendWhatsAppMessage(from, finalReply);

    // সফলভাবে পাঠানো হলে কথোপকথন সেভ
    if (sent) {
      await saveTurn(from, question, finalReply);
    }

  } catch (error) {
    console.error(
      'Message processing error:',
      error?.message || error
    );
  }
}

// =====================================================
// PART 3: MONGODB, GEMINI AI AND WHATSAPP SENDING
// =====================================================

let clientPromise = null;

// =====================================================
// MONGODB CONNECTION
// =====================================================

async function getChats() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is missing');
  }

  if (!clientPromise) {
    const client = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 4000,
      maxPoolSize: 5
    });

    clientPromise = client.connect();

    clientPromise.catch(() => {
      clientPromise = null;
    });
  }

  const client = await clientPromise;

  return client
    .db('whatsapp_bot')
    .collection('chats');
}

// =====================================================
// TIMEOUT FUNCTION
// =====================================================

function withTimeout(promise, ms) {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(
        new Error(`Operation timed out after ${ms} ms`)
      ),
      ms
    );
  });

  return Promise.race([promise, timeout])
    .finally(() => clearTimeout(timer));
}

// =====================================================
// READ CHAT HISTORY
// =====================================================

async function readHistory(phone) {
  const chats = await getChats();

  const doc = await chats.findOne({
    _id: phone
  });

  const messages = Array.isArray(doc?.messages)
    ? doc.messages
    : [];

  return messages
    .filter(item =>
      ['user', 'model'].includes(item?.role) &&
      typeof item?.text === 'string'
    )
    .slice(-MAX_HISTORY);
}

async function loadHistory(phone) {
  try {
    return await withTimeout(
      readHistory(phone),
      DB_TIMEOUT
    );

  } catch (error) {
    console.error(
      'MongoDB load error:',
      error.message
    );

    return [];
  }
}

// =====================================================
// SAVE CHAT HISTORY
// =====================================================

async function writeTurn(phone, question, reply) {
  const chats = await getChats();

  await chats.updateOne(
    { _id: phone },
    {
      $push: {
        messages: {
          $each: [
            {
              role: 'user',
              text: question
            },
            {
              role: 'model',
              text: reply
            }
          ],
          $slice: -MAX_HISTORY
        }
      },

      $set: {
        updatedAt: new Date()
      }
    },
    {
      upsert: true
    }
  );
}

async function saveTurn(phone, question, reply) {
  try {
    await withTimeout(
      writeTurn(phone, question, reply),
      DB_TIMEOUT
    );

    console.log('Conversation saved');

  } catch (error) {
    console.error(
      'MongoDB save error:',
      error.message
    );
  }
}

// =====================================================
// GEMINI AI RESPONSE
// =====================================================

async function getAIReply(history, question) {
  if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY is missing');
    return null;
  }

  const contents = [
    ...history.map(item => ({
      role: item.role,
      parts: [
        { text: item.text }
      ]
    })),

    {
      role: 'user',
      parts: [
        { text: question }
      ]
    }
  ];

  const deadline = Date.now() + AI_TIMEOUT;

  // প্রথমে প্রধান Gemini model চেষ্টা করবে।
  const firstReply = await askGemini(
    MAIN_MODEL,
    contents,
    deadline
  );

  if (firstReply) {
    return firstReply;
  }

  // প্রধান Model ব্যর্থ হলে বিকল্প Flash Model খুঁজবে।
  const alternativeModels = await findOtherModels();

  for (const model of alternativeModels) {
    if (Date.now() >= deadline) {
      break;
    }

    const reply = await askGemini(
      model,
      contents,
      deadline
    );

    if (reply) {
      return reply;
    }
  }

  return null;
}

// =====================================================
// ASK GEMINI MODEL
// =====================================================

async function askGemini(model, contents, deadline) {
  const timeLeft = deadline - Date.now();

  if (timeLeft < 1500) {
    return null;
  }

  try {
    const response = await axios.post(
      `${GEMINI_URL}/${model}:generateContent`,

      {
        system_instruction: {
          parts: [
            { text: SYSTEM_PROMPT }
          ]
        },

        contents,

        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 700
        }
      },

      {
        params: {
          key: GEMINI_API_KEY
        },

        timeout: Math.min(10000, timeLeft)
      }
    );

    const parts =
      response.data?.candidates?.[0]?.content?.parts || [];

    const answer = parts
      .filter(part =>
        typeof part.text === 'string' &&
        !part.thought
      )
      .map(part => part.text)
      .join('')
      .replace(/\*\*/g, '')
      .trim();

    if (answer) {
      console.log(`Gemini model used: ${model}`);
      return answer;
    }

    console.error(
      `Gemini returned an empty response: ${model}`
    );

    return null;

  } catch (error) {
    console.error(
      `Gemini error (${model}):`,
      error.response?.data || error.message
    );

    return null;
  }
}

// =====================================================
// FIND ALTERNATIVE GEMINI MODELS
// =====================================================

async function findOtherModels() {
  try {
    const response = await axios.get(
      GEMINI_URL,

      {
        params: {
          pageSize: 1000,
          key: GEMINI_API_KEY
        },

        timeout: 5000
      }
    );

    const excluded =
      /image|tts|audio|live|embed|computer|robotics/i;

    return (response.data?.models || [])

      .filter(item =>
        (item.supportedGenerationMethods || [])
          .includes('generateContent')
      )

      .map(item =>
        item.name.replace(/^models\//, '')
      )

      .filter(name =>
        name.startsWith('gemini-') &&
        name.includes('flash') &&
        name !== MAIN_MODEL &&
        !excluded.test(name)
      )

      .sort((a, b) => {
        const aLite = a.includes('lite') ? 0 : 1;
        const bLite = b.includes('lite') ? 0 : 1;

        return aLite - bLite ||
          b.localeCompare(
            a,
            undefined,
            { numeric: true }
          );
      })

      .slice(0, 4);

  } catch (error) {
    console.error(
      'Could not list alternative Gemini models:',
      error.response?.data || error.message
    );

    return [];
  }
}

// =====================================================
// SEND WHATSAPP MESSAGE
// =====================================================

async function sendWhatsAppMessage(to, message) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.error(
      'WhatsApp environment variables are missing'
    );

    return false;
  }

  try {
    await axios.post(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${PHONE_NUMBER_ID}/messages`,

      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,

        type: 'text',

        text: {
          preview_url: false,
          body: String(message).slice(0, 4000)
        }
      },

      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json'
        },

        timeout: 10000
      }
    );

    console.log(
      'WhatsApp message sent successfully'
    );

    return true;

  } catch (error) {
    console.error(
      'WhatsApp sending error:',
      error.response?.data || error.message
    );

    return false;
  }
}
