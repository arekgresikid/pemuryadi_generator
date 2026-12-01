import React, { useState, useMemo, useEffect } from 'react';
import {
  Globe,
  MapPin,
  Coins,
  Landmark,
  Compass,
  ChevronRight,
  X,
  Target,
  Loader2,
  CheckCircle2,
  XCircle,
  Printer,
  Award,
  Volume2,
  VolumeX,
  Search,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import { GoogleGenAI } from '../lib/genai';
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  ZoomableGroup,
} from 'react-simple-maps';
import { useAuth } from '../AuthContext';
import { universalPrint, getWatermarkHtml } from '../utils/print';
import { gameAudio, isGameAudioMuted, setGameAudioMuted } from '../lib/gameAudio';
import toast from 'react-hot-toast';

interface PinDetails {
  adatBudaya?: string;
  senjataTradisional?: string;
  makananKhas?: string;
  pakaian?: string;
  bahasa?: string;
  kearifanLokal?: string;
}

interface Pin {
  name: string;
  characteristic: string;
  coordinates: [number, number]; // [longitude, latitude]
  details?: PinDetails;
}

interface CountryData {
  currency: string;
  characteristic: string;
  flag: string;
  center: [number, number];
  zoom: number;
  pins: Pin[];
  islands?: Pin[];
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface PassportState {
  stamps: string[]; // key: `${country}::${pinName}`
  xp: number;
}

const PASSPORT_STORAGE_KEY = 'digen_adventure_passport_v1';
const geoUrl = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

const WORLD_DATA: Record<string, Record<string, CountryData>> = {
  Asia: {
    Indonesia: {
      currency: 'Rupiah (IDR)',
      characteristic: 'Negara kepulauan terbesar di dunia dengan 38 provinsi dan kekayaan budaya Nusantara yang beragam.',
      flag: '🇮🇩',
      center: [118, -2],
      zoom: 4.8,
      pins: [],
      islands: [
        {
          name: 'Sumatera',
          characteristic: 'Gajah Sumatera, Danau Toba, dan warisan budaya Melayu, Aceh, Batak, serta Minangkabau.',
          coordinates: [101.69, -0.58],
          details: {
            adatBudaya: 'Budaya Melayu, Minangkabau (matrilineal), Batak (Dalihan Na Tolu), dan Tari Saman Aceh.',
            senjataTradisional: 'Rencong (Aceh), Keris Melayu, Piso Surit.',
            makananKhas: 'Rendang, Pempek Palembang, Mie Aceh, Arsik.',
            pakaian: 'Ulos, Bundo Kanduang, Aesan Gede, Baju Kurung.',
            bahasa: 'Bahasa Melayu, Batak, Minangkabau, Aceh, Lampung.',
            kearifanLokal: 'Lubuk Larangan (pelestarian ikan sungai) dan musyawarah adat nagari.',
          },
        },
        {
          name: 'Jawa',
          characteristic: 'Candi Borobudur, Gunung Bromo, pusat sejarah kerajaan Nusantara, dan budaya batik.',
          coordinates: [110.1, -7.61],
          details: {
            adatBudaya: 'Budaya Jawa, Sunda, Betawi, dan Madura; Wayang Kulit, Angklung, Gamelan.',
            senjataTradisional: 'Keris, Kujang (Sunda), Golok (Betawi), Celurit (Madura).',
            makananKhas: 'Gudeg, Rawon, Soto Betawi, Nasi Liwet, Sate Madura.',
            pakaian: 'Kebaya, Beskap, Batik, Pangsi.',
            bahasa: 'Bahasa Jawa, Sunda, Madura, Betawi.',
            kearifanLokal: 'Gotong royong (sambatan), pranata mangsa, dan tata krama unggah-ungguh.',
          },
        },
        {
          name: 'Kalimantan',
          characteristic: 'Hutan hujan tropis paru-paru dunia, Sungai Mahakam & Kapuas, Orangutan, dan Ibu Kota Nusantara.',
          coordinates: [114.5, 0.5],
          details: {
            adatBudaya: 'Budaya Dayak, Banjar, dan Kutai; Tari Enggang, Upacara Erau, Pasar Terapung.',
            senjataTradisional: 'Mandau, Sumpit, Dohong.',
            makananKhas: 'Soto Banjar, Ketupat Kandangan, Nasi Bekepor, Amplang.',
            pakaian: 'King Baba, King Bibinge, Baju Baamar Galung Pancar Matahari.',
            bahasa: 'Bahasa Dayak, Banjar, Kutai, Melayu Pontianak.',
            kearifanLokal: 'Falsafah Huma Betang, hutan larangan adat, dan pelestarian sungai.',
          },
        },
        {
          name: 'Sulawesi',
          characteristic: 'Pulau berbentuk huruf K, Taman Nasional Wakatobi, dan tradisi pelaut Phinisi.',
          coordinates: [120.2, -2.2],
          details: {
            adatBudaya: 'Budaya Bugis, Makassar, Toraja, Minahasa, Gorontalo; Upacara Rambu Solo.',
            senjataTradisional: 'Badik, Parang Salawaku Minahasa.',
            makananKhas: 'Coto Makassar, Konro, Kapurung, Tinutuan (Bubur Manado).',
            pakaian: 'Baju Bodo, Baju Pokko Toraja.',
            bahasa: 'Bahasa Bugis, Makassar, Toraja, Minahasa, Kaili.',
            kearifanLokal: "Filosofi Siri' na Pacce, Mapalus (gotong royong Minahasa), dan pembuatan kapal Phinisi.",
          },
        },
        {
          name: 'Bali & Nusa Tenggara',
          characteristic: 'Pulau Dewata, Taman Nasional Komodo, tenun ikat, dan pesona bahari timur.',
          coordinates: [118.2, -8.6],
          details: {
            adatBudaya: 'Budaya Bali (Hindu), Sasak Lombok, Sumbawa, Flores, Sumba; Tari Kecak & Pasola.',
            senjataTradisional: 'Keris Bali, Sundu, Tulup.',
            makananKhas: 'Ayam Betutu, Plecing Kangkung, Se\'i Sapi, Jagung Bose.',
            pakaian: 'Payas Agung, Lambung Sasak, Kain Tenun Ikat NTT.',
            bahasa: 'Bahasa Bali, Sasak, Sumbawa, Manggarai, Tetun.',
            kearifanLokal: 'Subak (sistem irigasi sawah warisan UNESCO) dan falsafah Tri Hita Karana.',
          },
        },
        {
          name: 'Maluku',
          characteristic: 'Kepulauan Rempah legendaris (cengkih & pala), Laut Banda, dan budaya pela gandong.',
          coordinates: [128.5, -3.2],
          details: {
            adatBudaya: 'Budaya Maluku & Maluku Utara; Tari Cakalele, musik Tifa dan Toto Buang.',
            senjataTradisional: 'Parang Salawaku, Kalawai (tombak laut).',
            makananKhas: 'Ikan Kuah Pala Banda, Papeda Maluku, Kohu-kohu, Sambal Colo-colo.',
            pakaian: 'Baju Cele, Manteren Lamo (Maluku Utara).',
            bahasa: 'Bahasa Melayu Ambon, Ternate, Tidore, Kei.',
            kearifanLokal: 'Sasi (larangan adat panen laut/hutan sementara demi keberlanjutan) dan persaudaraan Pela Gandong.',
          },
        },
        {
          name: 'Papua',
          characteristic: 'Kepulauan Raja Ampat, Burung Cenderawasih, Pegunungan Jayawijaya, dan keragaman bahasa.',
          coordinates: [137.8, -4.1],
          details: {
            adatBudaya: 'Budaya Asmat, Dani, Biak, Sentani; Ukiran kayu Asmat, Tradisi Bakar Batu, Rumah Honai.',
            senjataTradisional: 'Busur & Panah, Pisau Belati tulang kasuari.',
            makananKhas: 'Papeda, Ikan Kuah Kuning, Udang Selingkuh Wamena, Sagu Lempeng.',
            pakaian: 'Rok Rumbai (Sali), Koteka, Noken (tas rajut warisan UNESCO).',
            bahasa: 'Bahasa Dani, Asmat, Biak, Sentani, Mee.',
            kearifanLokal: 'Noken sebagai simbol kemandirian, dan kearifan menjaga hutan sebagai sumber kehidupan.',
          },
        },
      ],
    },
    Jepang: {
      currency: 'Yen (JPY)',
      characteristic: 'Negara Matahari Terbit yang memadukan tradisi bersejarah dengan inovasi teknologi modern.',
      flag: '🇯🇵',
      center: [138, 36],
      zoom: 6,
      pins: [
        { name: 'Tokyo', characteristic: 'Metropolitan terbesar dan pusat inovasi teknologi Jepang.', coordinates: [139.69, 35.68] },
        { name: 'Kyoto', characteristic: 'Pusat budaya klasik dengan ribuan kuil dan tradisi teh.', coordinates: [135.76, 35.01] },
        { name: 'Gunung Fuji', characteristic: 'Ikon alam dan gunung berapi tertinggi di Jepang.', coordinates: [138.72, 35.36] },
      ],
    },
    'Arab Saudi': {
      currency: 'Riyal (SAR)',
      characteristic: "Negara di Semenanjung Arab, pusat peradaban Islam dengan Ka'bah di Mekkah.",
      flag: '🇸🇦',
      center: [45, 24],
      zoom: 4,
      pins: [
        { name: 'Mekkah', characteristic: "Kota suci umat Islam dan lokasi Masjidil Haram serta Ka'bah.", coordinates: [39.82, 21.42] },
        { name: 'Madinah', characteristic: 'Kota suci kedua dan lokasi Masjid Nabawi.', coordinates: [39.61, 24.46] },
        { name: 'Riyadh', characteristic: 'Ibu kota dan pusat ekonomi modern Semenanjung Arab.', coordinates: [46.71, 24.71] },
      ],
    },
    Tiongkok: {
      currency: 'Yuan (CNY)',
      characteristic: 'Negara dengan sejarah peradaban ribuan tahun dan kemajuan sains serta industri modern.',
      flag: '🇨🇳',
      center: [104, 35],
      zoom: 3,
      pins: [
        { name: 'Tembok Besar', characteristic: 'Struktur pertahanan bersejarah terpanjang di dunia.', coordinates: [116.57, 40.43] },
        { name: 'Beijing', characteristic: 'Ibu kota negara dan lokasi Kota Terlarang.', coordinates: [116.4, 39.9] },
        { name: 'Shanghai', characteristic: 'Pusat perdagangan dan kota pelabuhan internasional.', coordinates: [121.47, 31.23] },
      ],
    },
    India: {
      currency: 'Rupee (INR)',
      characteristic: 'Negara dengan keragaman budaya, sejarah ilmu pengetahuan, dan ikon arsitektur Taj Mahal.',
      flag: '🇮🇳',
      center: [78, 22],
      zoom: 4,
      pins: [
        { name: 'Taj Mahal', characteristic: 'Monumen marmer putih Situs Warisan Dunia UNESCO di Agra.', coordinates: [78.04, 27.17] },
        { name: 'New Delhi', characteristic: 'Ibu kota negara dengan sejarah peradaban panjang.', coordinates: [77.2, 28.61] },
        { name: 'Mumbai', characteristic: 'Pusat ekonomi dan industri perfilman India.', coordinates: [72.87, 19.07] },
      ],
    },
    'Korea Selatan': {
      currency: 'Won (KRW)',
      characteristic: 'Perpaduan warisan dinasti Joseon, disiplin pendidikan, dan inovasi industri kreatif global.',
      flag: '🇰🇷',
      center: [127.5, 36],
      zoom: 6,
      pins: [
        { name: 'Seoul', characteristic: 'Ibu kota dengan Istana Gyeongbokgung dan distrik teknologi.', coordinates: [126.97, 37.56] },
        { name: 'Pulau Jeju', characteristic: 'Pulau vulkanik warisan alam dunia UNESCO.', coordinates: [126.53, 33.49] },
      ],
    },
    Thailand: {
      currency: 'Baht (THB)',
      characteristic: 'Negara ASEAN terkenal dengan arsitektur kuil, pertanian padi, dan pasar terapung.',
      flag: '🇹🇭',
      center: [100, 15],
      zoom: 5,
      pins: [
        { name: 'Bangkok', characteristic: 'Ibu kota di tepi Sungai Chao Phraya dengan Istana Agung.', coordinates: [100.5, 13.75] },
        { name: 'Chiang Mai', characteristic: 'Pusat budaya tradisional Thailand Utara.', coordinates: [98.98, 18.78] },
      ],
    },
  },
  Eropa: {
    Prancis: {
      currency: 'Euro (EUR)',
      characteristic: 'Negara seni, sains, sejarah revolusi, dan kuliner terkenal dengan Menara Eiffel.',
      flag: '🇫🇷',
      center: [2, 46],
      zoom: 5,
      pins: [
        { name: 'Paris', characteristic: 'Ibu kota, lokasi Menara Eiffel dan Museum Louvre.', coordinates: [2.35, 48.85] },
        { name: 'Lyon', characteristic: 'Kota bersejarah pusat kuliner dan tekstil sutra.', coordinates: [4.83, 45.76] },
      ],
    },
    Inggris: {
      currency: 'Pound Sterling (GBP)',
      characteristic: 'Negara kepulauan dengan warisan revolusi industri, ilmu pengetahuan, dan sistem parlemen.',
      flag: '🇬🇧',
      center: [-2, 54],
      zoom: 5,
      pins: [
        { name: 'London', characteristic: 'Big Ben, Sungai Thames, dan British Museum.', coordinates: [-0.12, 51.5] },
        { name: 'Stonehenge', characteristic: 'Monumen batu prasejarah yang terkenal di dunia.', coordinates: [-1.82, 51.17] },
      ],
    },
    Italia: {
      currency: 'Euro (EUR)',
      characteristic: 'Pusat peradaban Romawi kuno dan seni Renaisans Eropa.',
      flag: '🇮🇹',
      center: [12, 42],
      zoom: 5,
      pins: [
        { name: 'Roma', characteristic: 'Koloseum dan peninggalan Kekaisaran Romawi.', coordinates: [12.49, 41.9] },
        { name: 'Venesia', characteristic: 'Kota kanal bersejarah di pesisir Laut Adriatik.', coordinates: [12.31, 45.44] },
        { name: 'Menara Pisa', characteristic: 'Menara lonceng miring ikonik di Tuscany.', coordinates: [10.39, 43.72] },
      ],
    },
    Jerman: {
      currency: 'Euro (EUR)',
      characteristic: 'Pusat teknik, manufaktur, sains, dan sejarah persatuan Eropa.',
      flag: '🇩🇪',
      center: [10, 51],
      zoom: 5,
      pins: [
        { name: 'Berlin', characteristic: 'Ibu kota dengan Gerbang Brandenburg dan sejarah Tembok Berlin.', coordinates: [13.4, 52.52] },
        { name: 'Munich', characteristic: 'Pusat kebudayaan Bavaria dan museum sains Deutsches Museum.', coordinates: [11.58, 48.13] },
      ],
    },
    Spanyol: {
      currency: 'Euro (EUR)',
      characteristic: 'Negara di Semenanjung Iberia dengan warisan budaya Andalusia, arsitektur, dan maritim.',
      flag: '🇪🇸',
      center: [-4, 40],
      zoom: 5,
      pins: [
        { name: 'Madrid', characteristic: 'Ibu kota dengan Museum Prado dan Istana Kerajaan.', coordinates: [-3.7, 40.41] },
        { name: 'Barcelona', characteristic: 'Kota pesisir dengan karya arsitektur Sagrada Familia.', coordinates: [2.17, 41.38] },
      ],
    },
  },
  Amerika: {
    'Amerika Serikat': {
      currency: 'US Dollar (USD)',
      characteristic: 'Negara federal dengan keragaman geografis, riset antariksa, dan teknologi global.',
      flag: '🇺🇸',
      center: [-98, 38],
      zoom: 3,
      pins: [
        { name: 'New York', characteristic: 'Patung Liberty dan markas besar Perserikatan Bangsa-Bangsa.', coordinates: [-74.0, 40.71] },
        { name: 'Grand Canyon', characteristic: 'Ngarai geologi raksasa yang terbentuk oleh Sungai Colorado.', coordinates: [-112.11, 36.1] },
        { name: 'San Francisco', characteristic: 'Jembatan Golden Gate dan pusat inovasi Silicon Valley.', coordinates: [-122.41, 37.77] },
      ],
    },
    Brasil: {
      currency: 'Real (BRL)',
      characteristic: 'Negara terbesar di Amerika Selatan dengan Hutan Amazon dan Sungai Amazon.',
      flag: '🇧🇷',
      center: [-52, -10],
      zoom: 3,
      pins: [
        { name: 'Rio de Janeiro', characteristic: 'Patung Kristus Penebus dan Teluk Guanabara.', coordinates: [-43.17, -22.9] },
        { name: 'Hutan Amazon', characteristic: 'Hutan hujan tropis terluas dengan keanekaragaman hayati tinggi.', coordinates: [-60.02, -3.11] },
      ],
    },
    Kanada: {
      currency: 'Canadian Dollar (CAD)',
      characteristic: 'Negara terluas kedua di dunia dengan ribuan danau dan ekosistem tundra-hutan boreal.',
      flag: '🇨🇦',
      center: [-95, 60],
      zoom: 2.2,
      pins: [
        { name: 'Air Terjun Niagara', characteristic: 'Air terjun besar di perbatasan Kanada dan AS.', coordinates: [-79.03, 43.08] },
        { name: 'Toronto', characteristic: 'Kota multikultural terbesar dengan Menara CN.', coordinates: [-79.38, 43.65] },
      ],
    },
    Meksiko: {
      currency: 'Peso Meksiko (MXN)',
      characteristic: 'Warisan peradaban kuno Maya dan Aztec serta keanekaragaman budaya Amerika Tengah.',
      flag: '🇲🇽',
      center: [-102, 23],
      zoom: 4,
      pins: [
        { name: 'Chichen Itza', characteristic: 'Kompleks piramida peninggalan peradaban Maya.', coordinates: [-88.56, 20.68] },
        { name: 'Mexico City', characteristic: 'Ibu kota yang berdiri di bekas kota kuno Tenochtitlan.', coordinates: [-99.13, 19.43] },
      ],
    },
  },
  Afrika: {
    Mesir: {
      currency: 'Pound Mesir (EGP)',
      characteristic: 'Peradaban kuno Lembah Sungai Nil dan Terusan Suez sebagai jalur pelayaran dunia.',
      flag: '🇪🇬',
      center: [30, 26],
      zoom: 5,
      pins: [
        { name: 'Kairo', characteristic: 'Ibu kota dan lokasi kompleks Piramida Giza.', coordinates: [31.23, 30.04] },
        { name: 'Luxor', characteristic: 'Kota kuil bersejarah dan Lembah Para Raja.', coordinates: [32.63, 25.68] },
      ],
    },
    'Afrika Selatan': {
      currency: 'Rand (ZAR)',
      characteristic: 'Keanekaragaman satwa sabana dan sejarah perjuangan kesetaraan Nelson Mandela.',
      flag: '🇿🇦',
      center: [24, -29],
      zoom: 5,
      pins: [
        { name: 'Cape Town', characteristic: 'Table Mountain dan pertemuan Samudra Atlantik–Hindia.', coordinates: [18.42, -33.92] },
        { name: 'Taman Nasional Kruger', characteristic: 'Salah satu kawasan konservasi satwa terbesar di Afrika.', coordinates: [31.59, -23.98] },
      ],
    },
    Maroko: {
      currency: 'Dirham Maroko (MAD)',
      characteristic: 'Negara Afrika Utara di gerbang Selat Gibraltar dengan perpaduan budaya Arab dan Amazigh.',
      flag: '🇲🇦',
      center: [-7, 31],
      zoom: 5,
      pins: [
        { name: 'Marrakesh', characteristic: 'Kota bersejarah dengan arsitektur bata merah dan pasar tradisional.', coordinates: [-8.0, 31.62] },
        { name: 'Fez', characteristic: 'Lokasi Universitas Al-Qarawiyyin, salah satu universitas tertua di dunia.', coordinates: [-5.0, 34.03] },
      ],
    },
    Nigeria: {
      currency: 'Naira (NGN)',
      characteristic: 'Negara berpenduduk terbanyak di Afrika dengan budaya Yoruba, Igbo, dan Hausa.',
      flag: '🇳🇬',
      center: [8, 9],
      zoom: 5,
      pins: [
        { name: 'Lagos', characteristic: 'Kota pelabuhan dan pusat ekonomi Afrika Barat.', coordinates: [3.37, 6.52] },
        { name: 'Abuja', characteristic: 'Ibu kota modern yang dirancang di wilayah tengah Nigeria.', coordinates: [7.49, 9.07] },
      ],
    },
  },
  Australia: {
    Australia: {
      currency: 'Australian Dollar (AUD)',
      characteristic: 'Benua terkecil dengan satwa endemik berkantung serta terumbu karang terpanjang.',
      flag: '🇦🇺',
      center: [133, -25],
      zoom: 4,
      pins: [
        { name: 'Sydney', characteristic: 'Gedung Opera Sydney dan pelabuhan alami terbesar.', coordinates: [151.2, -33.86] },
        { name: 'Great Barrier Reef', characteristic: 'Ekosistem terumbu karang terbesar di dunia.', coordinates: [145.81, -16.48] },
        { name: 'Uluru', characteristic: 'Formasi batu pasir raksasa bernilai sakral bagi suku Aborigin.', coordinates: [131.03, -25.34] },
      ],
    },
    'Selandia Baru': {
      currency: 'New Zealand Dollar (NZD)',
      characteristic: 'Negara kepulauan Pasifik dengan pegunungan gletser dan budaya suku Maori.',
      flag: '🇳🇿',
      center: [174, -41],
      zoom: 5,
      pins: [
        { name: 'Auckland', characteristic: 'Kota pelabuhan terbesar di Pulau Utara.', coordinates: [174.76, -36.84] },
        { name: 'Queenstown', characteristic: 'Kawasan danau glasial dan Pegunungan Alpen Selatan.', coordinates: [168.66, -45.03] },
      ],
    },
  },
};

function loadPassport(): PassportState {
  try {
    const raw = localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return { stamps: [], xp: 0 };
    const parsed = JSON.parse(raw);
    return {
      stamps: Array.isArray(parsed?.stamps) ? parsed.stamps : [],
      xp: Number(parsed?.xp || 0),
    };
  } catch {
    return { stamps: [], xp: 0 };
  }
}

export default function AdventureJourney() {
  const { profile } = useAuth();
  const [mapScope, setMapScope] = useState<'nusantara' | 'dunia'>('nusantara');
  const [playMode, setPlayMode] = useState<'explore' | 'guess'>('explore');
  const [eduLevel, setEduLevel] = useState<'SD' | 'SMP' | 'SMA'>('SD');
  const [selectedContinent, setSelectedContinent] = useState<string>('Asia');
  const [selectedCountry, setSelectedCountry] = useState<string>('Indonesia');
  const [activePin, setActivePin] = useState<Pin | null>(null);
  const [customRegionInput, setCustomRegionInput] = useState('');
  const [muted, setMuted] = useState(() => isGameAudioMuted());

  // AI Loading & Quiz states
  const [isGenerating, setIsGenerating] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Guess-on-Map Classroom Mode states
  const [guessTarget, setGuessTarget] = useState<Pin | null>(null);
  const [guessClues, setGuessClues] = useState<string[]>([]);
  const [revealedClues, setRevealedClues] = useState<number>(1);
  const [guessStatus, setGuessStatus] = useState<'idle' | 'playing' | 'won' | 'wrong'>('idle');
  const [lastWrongName, setLastWrongName] = useState<string>('');

  // Passport progress persisted in localStorage
  const [passport, setPassport] = useState<PassportState>(() => loadPassport());

  useEffect(() => {
    try {
      localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(passport));
    } catch {
      // ignore storage quota
    }
  }, [passport]);

  const continents = Object.keys(WORLD_DATA);
  const countries = Object.keys(WORLD_DATA[selectedContinent] || {});
  const currentData = WORLD_DATA[selectedContinent]?.[selectedCountry];

  const pinsToDisplay = useMemo(() => {
    if (!currentData) return [];
    return currentData.islands || currentData.pins || [];
  }, [currentData]);

  const stampKey = (country: string, pinName: string) => `${country}::${pinName}`;

  const awardStampAndXp = (country: string, pinName: string, earnedXp: number) => {
    const key = stampKey(country, pinName);
    setPassport(prev => {
      const alreadyHas = prev.stamps.includes(key);
      return {
        stamps: alreadyHas ? prev.stamps : [...prev.stamps, key],
        xp: prev.xp + earnedXp,
      };
    });
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setGameAudioMuted(next);
  };

  const handleScopeSwitch = (scope: 'nusantara' | 'dunia') => {
    gameAudio.click();
    setMapScope(scope);
    setActivePin(null);
    setGuessStatus('idle');
    setGuessTarget(null);
    if (scope === 'nusantara') {
      setSelectedContinent('Asia');
      setSelectedCountry('Indonesia');
    } else if (selectedCountry === 'Indonesia') {
      setSelectedContinent('Asia');
      setSelectedCountry('Jepang');
    }
  };

  const handleContinentChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const continent = e.target.value;
    setSelectedContinent(continent);
    const firstCountry = Object.keys(WORLD_DATA[continent])[0];
    setSelectedCountry(firstCountry);
    setActivePin(null);
    setGuessStatus('idle');
    setGuessTarget(null);
  };

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedCountry(e.target.value);
    setActivePin(null);
    setGuessStatus('idle');
    setGuessTarget(null);
  };

  const fetchPinDetailsAndQuiz = async (pin: Pin, openQuizImmediately: boolean) => {
    setIsGenerating(true);
    setQuizQuestions([]);
    setQuizIndex(0);
    setSelectedAnswer(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
    if (openQuizImmediately) setShowQuizModal(true);

    try {
      const ai = new GoogleGenAI({});
      const jenjangGuidance =
        eduLevel === 'SD'
          ? 'Bahasa sederhana, konkret, dan ramah untuk murid SD (usia 7-12 tahun).'
          : eduLevel === 'SMP'
          ? 'Bahasa informatif dengan keterkaitan geografi, sejarah, dan keragaman budaya untuk murid SMP.'
          : 'Bahasa analitis yang menyinggung konteks sosial-budaya, ekologi, atau sejarah untuk murid SMA/SMK.';

      const prompt = `Anda adalah pakar geografi dan budaya untuk media pembelajaran Kurikulum Merdeka Kemendikdasmen.
Berikan profil ringkas dan 3 soal kuis Pilihan Ganda (A/B/C/D) spesifik tentang wilayah "${pin.name}" di negara "${selectedCountry}".
Tingkat Murid: ${eduLevel}. ${jenjangGuidance}
WAJIB gunakan istilah "Murid" (bukan "siswa" atau "peserta didik").
PENTING: Semua informasi dan soal HARUS akurat dan spesifik untuk "${pin.name}" (${selectedCountry}).

Kembalikan HANYA JSON murni (tanpa markdown \`\`\`json):
{
  "characteristic": "1-2 kalimat ciri khas utama wilayah ini",
  "adatBudaya": "Ringkasan adat, seni, atau tradisi khas",
  "senjataTradisional": "Senjata tradisional / artefak khas (atau tulis '-' jika tidak relevan)",
  "makananKhas": "Makanan atau kuliner khas",
  "pakaian": "Pakaian tradisional / busana khas",
  "bahasa": "Bahasa daerah / bahasa utama",
  "kearifanLokal": "Nilai kearifan lokal / filosofi masyarakat setempat",
  "quiz": [
    {
      "question": "Pertanyaan pilihan ganda yang jelas",
      "options": ["Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D"],
      "correctIndex": 0,
      "explanation": "Penjelasan singkat 1-2 kalimat mengapa jawaban ini benar"
    }
  ]
}
Pastikan array "quiz" berisi tepat 3 soal dengan variasi correctIndex (0, 1, 2, atau 3).`;

      const response = await ai.models.generateContent({
        model: 'openai',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      const raw = (response.text || '{}').replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(raw);

      const updatedPin: Pin = {
        ...pin,
        characteristic: parsed.characteristic || pin.characteristic,
        details: {
          adatBudaya: parsed.adatBudaya || pin.details?.adatBudaya,
          senjataTradisional: parsed.senjataTradisional || pin.details?.senjataTradisional,
          makananKhas: parsed.makananKhas || pin.details?.makananKhas,
          pakaian: parsed.pakaian || pin.details?.pakaian,
          bahasa: parsed.bahasa || pin.details?.bahasa,
          kearifanLokal: parsed.kearifanLokal || pin.details?.kearifanLokal,
        },
      };
      setActivePin(updatedPin);

      const validQuiz: QuizQuestion[] = Array.isArray(parsed.quiz)
        ? parsed.quiz
            .filter((q: any) => q?.question && Array.isArray(q?.options) && q.options.length >= 4)
            .slice(0, 3)
            .map((q: any) => ({
              question: String(q.question),
              options: q.options.slice(0, 4).map(String),
              correctIndex: Math.min(3, Math.max(0, Number(q.correctIndex) || 0)),
              explanation: String(q.explanation || 'Jawaban sesuai dengan fakta geografis dan budaya setempat.'),
            }))
        : [];

      if (validQuiz.length === 0) {
        throw new Error('Kuis tidak dapat dibentuk dari respons AI. Silakan coba ulang.');
      }
      setQuizQuestions(validQuiz);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyiapkan misi eksplorasi.');
      if (openQuizImmediately) setShowQuizModal(false);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCustomRegionExplore = async (e: React.FormEvent) => {
    e.preventDefault();
    const regionName = customRegionInput.trim();
    if (!regionName) return;
    gameAudio.click();
    const customPin: Pin = {
      name: regionName,
      characteristic: `Eksplorasi wilayah ${regionName} (${selectedCountry})`,
      coordinates: currentData?.center || [118, -2],
    };
    setActivePin(customPin);
    await fetchPinDetailsAndQuiz(customPin, false);
    toast.success(`Profil wilayah ${regionName} siap dieksplorasi!`);
  };

  const handleAnswerOption = (optionIdx: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(optionIdx);
    const currentQ = quizQuestions[quizIndex];
    if (currentQ && optionIdx === currentQ.correctIndex) {
      gameAudio.correct();
      setQuizCorrectCount(prev => prev + 1);
    } else {
      gameAudio.wrong();
    }
  };

  const handleNextQuizStep = () => {
    gameAudio.click();
    if (quizIndex + 1 < quizQuestions.length) {
      setQuizIndex(prev => prev + 1);
      setSelectedAnswer(null);
    } else {
      setQuizFinished(true);
      const earned = quizCorrectCount * 40 + 30;
      if (activePin) {
        awardStampAndXp(selectedCountry, activePin.name, earned);
      }
      gameAudio.win();
    }
  };

  // --- Mode Tebak Lokasi di Peta (Proyektor Kelas) ---
  const startGuessGame = () => {
    if (pinsToDisplay.length < 2) {
      toast.error('Minimal perlu 2 lokasi di peta ini untuk mode Tebak Lokasi.');
      return;
    }
    gameAudio.click();
    const target = pinsToDisplay[Math.floor(Math.random() * pinsToDisplay.length)];
    const d = target.details;
    const clues: string[] = [];

    if (d?.makananKhas) {
      clues.push(`Kuliner khas dari wilayah ini antara lain: ${d.makananKhas}`);
    }
    if (d?.adatBudaya || d?.pakaian) {
      clues.push(
        `Tradisi / busana yang dikenal di wilayah ini: ${d?.adatBudaya || ''}${d?.pakaian ? ` (Busana: ${d.pakaian})` : ''}`
      );
    }
    if (d?.kearifanLokal || d?.senjataTradisional) {
      clues.push(
        `Kearifan lokal atau ciri budaya khasnya: ${d?.kearifanLokal || d?.senjataTradisional}`
      );
    }

    // Fallback clues for world pins without rich details
    if (clues.length === 0) {
      clues.push(`Lokasi ini berada di negara ${selectedCountry} (${selectedContinent}).`);
      clues.push(`Ciri khas utamanya: ${target.characteristic}`);
      clues.push(`Huruf awal nama lokasinya adalah "${target.name.charAt(0).toUpperCase()}" (${target.name.length} huruf).`);
    } else if (clues.length < 3) {
      clues.push(`Ciri utamanya: ${target.characteristic}`);
    }

    setGuessTarget(target);
    setGuessClues(clues.slice(0, 3));
    setRevealedClues(1);
    setGuessStatus('playing');
    setLastWrongName('');
    setActivePin(null);
  };

  const handlePinInteraction = (pin: Pin) => {
    if (playMode === 'guess' && guessStatus === 'playing' && guessTarget) {
      if (pin.name === guessTarget.name) {
        const bonusXp = revealedClues === 1 ? 150 : revealedClues === 2 ? 100 : 50;
        awardStampAndXp(selectedCountry, pin.name, bonusXp);
        setGuessStatus('won');
        setActivePin(pin);
        gameAudio.win();
        toast.success(`Benar! Lokasinya adalah ${pin.name} (+${bonusXp} XP)`);
      } else {
        setLastWrongName(pin.name);
        setGuessStatus('wrong');
        gameAudio.wrong();
        setTimeout(() => {
          setGuessStatus(prev => (prev === 'wrong' ? 'playing' : prev));
        }, 1400);
      }
      return;
    }

    gameAudio.click();
    setActivePin(pin);
    setQuizQuestions([]);
  };

  const handlePrintWorksheet = () => {
    const focusName = activePin ? `${activePin.name} (${selectedCountry})` : `${selectedCountry} (${selectedContinent})`;
    const detailsRows = activePin?.details
      ? `
        <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:12px;">
          <tr><th style="width:28%;background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Aspek</th><th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Informasi Eksplorasi</th></tr>
          ${activePin.details.adatBudaya ? `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">Adat &amp; Budaya</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${activePin.details.adatBudaya}</td></tr>` : ''}
          ${activePin.details.makananKhas ? `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">Makanan Khas</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${activePin.details.makananKhas}</td></tr>` : ''}
          ${activePin.details.pakaian ? `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">Pakaian Adat</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${activePin.details.pakaian}</td></tr>` : ''}
          ${activePin.details.senjataTradisional ? `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">Senjata Tradisional</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${activePin.details.senjataTradisional}</td></tr>` : ''}
          ${activePin.details.bahasa ? `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">Bahasa Daerah</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${activePin.details.bahasa}</td></tr>` : ''}
          ${activePin.details.kearifanLokal ? `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">Kearifan Lokal</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${activePin.details.kearifanLokal}</td></tr>` : ''}
        </table>
      `
      : `
        <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:12px;">
          <tr><th style="width:30%;background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Wilayah / Lokasi</th><th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Karakteristik Utama</th></tr>
          ${pinsToDisplay
            .map(
              p =>
                `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">${p.name}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${p.characteristic}</td></tr>`
            )
            .join('')}
        </table>
      `;

    const quizHtml =
      quizQuestions.length > 0
        ? `
          <h3 style="margin:16px 0 8px;font-size:13px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">B. Latihan Misi Eksplorasi (Jenjang ${eduLevel})</h3>
          ${quizQuestions
            .map(
              (q, qi) => `
              <div style="margin-bottom:10px;font-size:12px;page-break-inside:avoid;">
                <div><strong>${qi + 1}.</strong> ${q.question}</div>
                <ul style="list-style:none;padding-left:16px;margin:4px 0 0;">
                  ${q.options.map((opt, oi) => `<li>${String.fromCharCode(65 + oi)}. ${opt}</li>`).join('')}
                </ul>
              </div>`
            )
            .join('')}
        `
        : '';

    const html = `
      ${getWatermarkHtml(profile)}
      <div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;position:relative;z-index:1;">
        <div style="border-bottom:2px solid #1d4ed8;padding-bottom:10px;margin-bottom:14px;">
          <h1 style="margin:0;font-size:18px;color:#1e3a8a;">LEMBAR EKSPLORASI MURID — ADVENTURE JOURNEY</h1>
          <p style="margin:4px 0 0;font-size:12px;color:#475569;">Fokus Wilayah: <strong>${focusName}</strong> · Jenjang: ${eduLevel} · Mata Uang: ${currentData?.currency || '-'}</p>
        </div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:11.5px;">
          <tr>
            <td style="width:50%;border:1px solid #cbd5e1;padding:5px 8px;">Nama Murid: ......................................</td>
            <td style="width:50%;border:1px solid #cbd5e1;padding:5px 8px;">Kelas / Tanggal: .................................</td>
          </tr>
        </table>
        <h3 style="margin:12px 0 6px;font-size:13px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">A. Ringkasan Geografi &amp; Budaya</h3>
        <p style="font-size:12px;line-height:1.5;margin:0 0 8px;">${activePin?.characteristic || currentData?.characteristic || ''}</p>
        ${detailsRows}
        ${quizHtml}
        <div style="margin-top:16px;padding:10px;border:1px dashed #64748b;border-radius:6px;font-size:12px;page-break-inside:avoid;">
          <strong>Refleksi Murid:</strong> Hal paling menarik apa yang kamu pelajari dari wilayah ${focusName} dan bagaimana cara kita ikut melestarikannya?
          <div style="height:48px;border-bottom:1px dotted #94a3b8;margin-top:10px;"></div>
        </div>
      </div>
    `;

    universalPrint(html, `Lembar Eksplorasi - ${focusName}`);
  };

  const countryCompletedCount = pinsToDisplay.filter(p =>
    passport.stamps.includes(stampKey(selectedCountry, p.name))
  ).length;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
      {/* Header Standar Website (Bersih, Tanpa AI Slop) */}
      <div className="px-6 py-4 bg-white border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
            <Globe size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 tracking-tight">Adventure Journey</h2>
            <p className="text-xs text-gray-500">
              Peta eksplorasi budaya, geografi Nusantara &amp; dunia dengan kuis misi interaktif untuk kelas.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switch Nusantara vs Dunia */}
          <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
            <button
              type="button"
              onClick={() => handleScopeSwitch('nusantara')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mapScope === 'nusantara'
                  ? 'bg-white text-blue-700 shadow-sm border border-gray-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Jelajah Nusantara
            </button>
            <button
              type="button"
              onClick={() => handleScopeSwitch('dunia')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mapScope === 'dunia'
                  ? 'bg-white text-blue-700 shadow-sm border border-gray-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Jelajah Dunia
            </button>
          </div>

          {/* Jenjang Murid */}
          <select
            value={eduLevel}
            onChange={e => setEduLevel(e.target.value as 'SD' | 'SMP' | 'SMA')}
            aria-label="Pilih Jenjang Murid"
            className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:border-blue-500 outline-none"
          >
            <option value="SD">Jenjang: SD</option>
            <option value="SMP">Jenjang: SMP</option>
            <option value="SMA">Jenjang: SMA/SMK</option>
          </select>

          {/* Status Paspor Penjelajah */}
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            <Award size={14} className="text-emerald-600" />
            <span>{passport.stamps.length} Stempel · {passport.xp} XP</span>
          </div>

          {/* Tombol Audio */}
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Nyalakan Efek Suara' : 'Matikan Efek Suara'}
            className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </div>

      {/* Sub-toolbar: Filter Wilayah, Daerah Kustom, Mode Bermain, & Cetak */}
      <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {mapScope === 'dunia' ? (
            <>
              <select
                value={selectedContinent}
                onChange={handleContinentChange}
                className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:border-blue-500 outline-none"
              >
                {continents.map(c => (
                  <option key={c} value={c}>Benua: {c}</option>
                ))}
              </select>
              <select
                value={selectedCountry}
                onChange={handleCountryChange}
                className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:border-blue-500 outline-none"
              >
                {countries.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </>
          ) : (
            <form onSubmit={handleCustomRegionExplore} className="flex items-center gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={customRegionInput}
                  onChange={e => setCustomRegionInput(e.target.value)}
                  placeholder="Eksplorasi daerah kustom (mis. Kutai, Toraja, Aceh)..."
                  className="bg-white border border-gray-200 rounded-xl pl-8 pr-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-blue-500 outline-none w-64 sm:w-72"
                />
              </div>
              <button
                type="submit"
                disabled={isGenerating || !customRegionInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Jelajahi
              </button>
            </form>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white p-1 border border-gray-200">
            <button
              type="button"
              onClick={() => {
                gameAudio.click();
                setPlayMode('explore');
                setGuessStatus('idle');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                playMode === 'explore' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Mode Eksplorasi
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayMode('guess');
                startGuessGame();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                playMode === 'guess' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <HelpCircle size={13} /> Tebak Lokasi
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintWorksheet}
            className="px-3 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Printer size={14} /> Cetak Lembar Murid
          </button>

          {passport.stamps.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Reset seluruh stempel dan XP Paspor Penjelajah?')) {
                  setPassport({ stamps: [], xp: 0 });
                }
              }}
              title="Reset Paspor"
              className="p-2 rounded-xl bg-white border border-gray-200 hover:bg-red-50 hover:text-red-600 text-gray-500 transition-colors"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area: Map + Sidebar */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-[600px]">
        {/* Map Stage */}
        <div className="flex-1 relative bg-white p-4 md:p-6 flex flex-col gap-4">
          {/* Banner Mode Tebak Lokasi (Jika Aktif) */}
          {playMode === 'guess' && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Tantangan Proyektor Kelas — Tebak Lokasi di Peta
                  </span>
                  {guessStatus === 'playing' && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-700">
                      Bonus: {revealedClues === 1 ? '150 XP' : revealedClues === 2 ? '100 XP' : '50 XP'}
                    </span>
                  )}
                </div>
                <ol className="list-decimal list-inside text-xs text-gray-800 space-y-1">
                  {guessClues.slice(0, revealedClues).map((clue, idx) => (
                    <li key={idx} className="leading-relaxed">{clue}</li>
                  ))}
                </ol>
                {guessStatus === 'wrong' && (
                  <p className="text-xs font-semibold text-red-600">
                    Bukan {lastWrongName}. Coba perhatikan petunjuknya dan klik lokasi lain di peta!
                  </p>
                )}
                {guessStatus === 'won' && guessTarget && (
                  <p className="text-xs font-bold text-emerald-700">
                    Tepat sekali! Jawabannya adalah {guessTarget.name}. Stempel Paspor berhasil ditambahkan.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {guessStatus === 'playing' && revealedClues < guessClues.length && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.click();
                      setRevealedClues(prev => Math.min(guessClues.length, prev + 1));
                    }}
                    className="px-3 py-2 rounded-lg bg-white border border-blue-200 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                  >
                    Buka Petunjuk {revealedClues + 1}
                  </button>
                )}
                <button
                  type="button"
                  onClick={startGuessGame}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                >
                  {guessStatus === 'won' ? 'Soal Berikutnya' : 'Acak Soal Baru'}
                </button>
              </div>
            </div>
          )}

          {/* Vector Map Canvas */}
          <div className="relative w-full flex-1 min-h-[420px] bg-slate-100 rounded-xl border border-gray-200 overflow-hidden">
            <ComposableMap
              projection="geoMercator"
              projectionConfig={{ scale: 150 }}
              className="w-full h-full"
            >
              <ZoomableGroup
                center={currentData?.center || [118, -2]}
                zoom={currentData?.zoom || 4}
                minZoom={1}
                maxZoom={16}
              >
                <Geographies geography={geoUrl}>
                  {({ geographies }) =>
                    geographies.map(geo => (
                      <Geography
                        key={geo.rsmKey}
                        geography={geo}
                        fill="#e2e8f0"
                        stroke="#ffffff"
                        strokeWidth={0.6}
                        style={{
                          default: { outline: 'none' },
                          hover: { fill: '#cbd5e1', outline: 'none' },
                          pressed: { fill: '#94a3b8', outline: 'none' },
                        }}
                      />
                    ))
                  }
                </Geographies>
                {pinsToDisplay.map(pin => {
                  const isStamped = passport.stamps.includes(stampKey(selectedCountry, pin.name));
                  const isSelected = activePin?.name === pin.name;
                  const pinFill = isSelected ? '#dc2626' : isStamped ? '#059669' : '#2563eb';
                  return (
                    <Marker
                      key={pin.name}
                      coordinates={pin.coordinates}
                      onClick={() => handlePinInteraction(pin)}
                    >
                      <g className="cursor-pointer">
                        <circle
                          cx="0"
                          cy="0"
                          r={isSelected ? 5.5 : 4.2}
                          fill={pinFill}
                          stroke="#ffffff"
                          strokeWidth={1.6}
                        />
                        <text
                          textAnchor="middle"
                          y={-9}
                          style={{
                            fontFamily: 'system-ui, sans-serif',
                            fill: '#0f172a',
                            fontSize: '7.5px',
                            fontWeight: 700,
                            pointerEvents: 'none',
                          }}
                        >
                          {isStamped ? `✓ ${pin.name}` : pin.name}
                        </text>
                      </g>
                    </Marker>
                  );
                })}
              </ZoomableGroup>
            </ComposableMap>

            {/* Legend Peta */}
            <div className="absolute bottom-3 left-3 bg-white/95 border border-gray-200 rounded-lg px-3 py-1.5 flex items-center gap-3 text-[11px] text-gray-600 shadow-sm">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Belum Selesai</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Stempel Paspor</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Dipilih</span>
            </div>

            {/* Active Pin Detail Panel */}
            {activePin && (
              <div className="absolute right-3 top-3 bottom-3 w-[calc(100%-24px)] sm:w-80 bg-white border border-gray-200 rounded-xl shadow-lg z-30 flex flex-col overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between bg-gray-50">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin size={16} className="text-blue-600 shrink-0" />
                    <h4 className="text-sm font-bold text-gray-900 truncate">{activePin.name}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePin(null)}
                    className="p-1 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-200/70"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                      Deskripsi Singkat
                    </div>
                    <p className="text-gray-800 leading-relaxed">{activePin.characteristic}</p>
                  </div>

                  {activePin.details ? (
                    <div className="space-y-2">
                      {[
                        { label: 'Adat & Budaya', value: activePin.details.adatBudaya },
                        { label: 'Makanan Khas', value: activePin.details.makananKhas },
                        { label: 'Pakaian Adat', value: activePin.details.pakaian },
                        { label: 'Senjata Tradisional', value: activePin.details.senjataTradisional },
                        { label: 'Bahasa', value: activePin.details.bahasa },
                        { label: 'Kearifan Lokal', value: activePin.details.kearifanLokal },
                      ].map(
                        (item, idx) =>
                          item.value &&
                          item.value !== '-' && (
                            <div key={idx} className="p-2.5 bg-white rounded-lg border border-gray-200">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700 mb-0.5">
                                {item.label}
                              </div>
                              <p className="text-gray-700 leading-relaxed">{item.value}</p>
                            </div>
                          )
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-blue-50 border border-blue-100 text-blue-800">
                      Klik tombol di bawah agar AI menyiapkan profil budaya lengkap beserta 3 soal misi untuk {activePin.name}.
                    </div>
                  )}
                </div>

                <div className="p-3 border-t border-gray-200 bg-gray-50 space-y-2">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => fetchPinDetailsAndQuiz(activePin, true)}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    {isGenerating ? <Loader2 size={15} className="animate-spin" /> : <Target size={15} />}
                    Mulai Misi Kuis ({eduLevel})
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Informasi Negara & Daftar Wilayah */}
        <div className="w-full lg:w-80 bg-gray-50 border-t lg:border-t-0 lg:border-l border-gray-200 p-5 space-y-5 overflow-y-auto">
          <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{currentData?.flag}</span>
              <div>
                <h3 className="text-base font-bold text-gray-900 leading-tight">{selectedCountry}</h3>
                <p className="text-[11px] text-gray-500 font-medium">{selectedContinent}</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-gray-100 text-xs">
              <div className="flex items-start gap-2.5">
                <Coins size={15} className="text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase text-gray-500">Mata Uang</div>
                  <div className="text-gray-800 font-medium">{currentData?.currency}</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Landmark size={15} className="text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase text-gray-500">Karakteristik</div>
                  <div className="text-gray-700 leading-relaxed">{currentData?.characteristic}</div>
                </div>
              </div>
            </div>

            {/* Progress Paspor Negara Ini */}
            <div className="pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between text-[11px] font-semibold text-gray-600 mb-1">
                <span>Progres Stempel</span>
                <span className="text-emerald-700">{countryCompletedCount} / {pinsToDisplay.length}</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{
                    width: `${pinsToDisplay.length ? (countryCompletedCount / pinsToDisplay.length) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Daftar Wilayah ({pinsToDisplay.length})
            </h4>
            <div className="space-y-1.5">
              {pinsToDisplay.map(pin => {
                const isStamped = passport.stamps.includes(stampKey(selectedCountry, pin.name));
                const isSelected = activePin?.name === pin.name;
                return (
                  <button
                    key={pin.name}
                    type="button"
                    onClick={() => handlePinInteraction(pin)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 text-blue-700'
                        : 'bg-white border-gray-200 text-gray-700 hover:border-blue-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      {isStamped ? (
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                      ) : (
                        <MapPin size={14} className="text-gray-400 shrink-0" />
                      )}
                      <span className="truncate">{pin.name}</span>
                    </span>
                    <ChevronRight size={14} className="shrink-0 opacity-60" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 bg-white border border-gray-200 rounded-xl text-[11px] text-gray-600 leading-relaxed">
            <div className="font-bold text-gray-800 mb-1 flex items-center gap-1.5">
              <Compass size={13} className="text-blue-600" /> Panduan Kelas
            </div>
            Klik pin di peta atau daftar wilayah untuk membuka materi &amp; Misi Kuis 3 soal, atau aktifkan{' '}
            <strong>Mode Tebak Lokasi</strong> untuk permainan tebak peta bersama murid di proyektor.
          </div>
        </div>
      </div>

      {/* Modal Kuis Misi Pilihan Ganda (Standar Bersih Tanpa AI Slop) */}
      {showQuizModal && (
        <div
          onClick={() => setShowQuizModal(false)}
          className="fixed inset-0 z-[100] bg-gray-900/50 flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-xl bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Misi Eksplorasi: {activePin?.name}
                </h3>
                <p className="text-xs text-gray-500">
                  {selectedCountry} · Jenjang {eduLevel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuizModal(false)}
                className="p-1.5 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-200/70"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {isGenerating ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                  <Loader2 size={32} className="animate-spin text-blue-600" />
                  <p className="text-sm font-medium text-gray-700">
                    Menyiapkan 3 soal misi geografi &amp; budaya ({eduLevel})...
                  </p>
                </div>
              ) : quizFinished ? (
                <div className="py-6 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <Award size={28} />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-gray-900">Misi Selesai!</h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Skor benar: <strong>{quizCorrectCount} dari {quizQuestions.length} soal</strong> · Stempel Paspor{' '}
                      <strong>{activePin?.name}</strong> berhasil diraih.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handlePrintWorksheet}
                      className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Printer size={14} /> Cetak Lembar Eksplorasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuizModal(false)}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      Kembali ke Peta
                    </button>
                  </div>
                </div>
              ) : quizQuestions[quizIndex] ? (
                <>
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                    <span>Soal {quizIndex + 1} dari {quizQuestions.length}</span>
                    <span>Benar: {quizCorrectCount}</span>
                  </div>

                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-900 leading-relaxed">
                    {quizQuestions[quizIndex].question}
                  </div>

                  <div className="space-y-2">
                    {quizQuestions[quizIndex].options.map((opt, idx) => {
                      const isPicked = selectedAnswer === idx;
                      const isCorrect = idx === quizQuestions[quizIndex].correctIndex;
                      let btnStyle = 'bg-white border-gray-200 text-gray-800 hover:border-blue-400 hover:bg-blue-50/40';
                      if (selectedAnswer !== null) {
                        if (isCorrect) {
                          btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                        } else if (isPicked) {
                          btnStyle = 'bg-red-50 border-red-400 text-red-900';
                        } else {
                          btnStyle = 'bg-gray-50 border-gray-200 text-gray-400';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={selectedAnswer !== null}
                          onClick={() => handleAnswerOption(idx)}
                          className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 transition-colors ${btnStyle}`}
                        >
                          <span>
                            <strong className="mr-2">{String.fromCharCode(65 + idx)}.</strong>
                            {opt}
                          </span>
                          {selectedAnswer !== null && isCorrect && (
                            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                          )}
                          {selectedAnswer !== null && isPicked && !isCorrect && (
                            <XCircle size={16} className="text-red-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedAnswer !== null && (
                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 leading-relaxed">
                      <strong className="block mb-1">Pembahasan:</strong>
                      {quizQuestions[quizIndex].explanation}
                    </div>
                  )}

                  {selectedAnswer !== null && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextQuizStep}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                      >
                        {quizIndex + 1 < quizQuestions.length ? 'Soal Berikutnya →' : 'Lihat Hasil & Ambil Stempel'}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-8 text-center text-xs text-gray-500">
                  Soal misi belum tersedia. Tutup dan coba lagi.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
