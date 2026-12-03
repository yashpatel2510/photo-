import type { OfficialSourceEntry } from '../types';

/**
 * Authority reference register carried forward from specification page 10.
 * Verify page availability, application channel, revision date and exceptions
 * before marking an entry as officially verified.
 */
export const OFFICIAL_SOURCES: OfficialSourceEntry[] = [
  {
    id: 'in-passport-icao',
    country: 'India',
    authority: 'Passport Seva / Ministry of External Affairs',
    title: 'India — Passport Seva / ICAO photo guidelines',
    url: 'https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf',
    channel: 'Passport Seva / ICAO Guidance',
    notes:
      'India has differing paper, capture and overseas instructions. Verify specific channel before printing.',
  },
  {
    id: 'in-overseas-sop',
    country: 'India',
    authority: 'Passport Seva / Indian Missions Abroad',
    title: 'India — overseas application photo SOP',
    url: 'https://embassy5.passportindia.gov.in/AppMissionUIProject/pdf/GPSP_PhotoGraph_SOP.pdf',
    channel: 'Overseas / Mission Application',
    notes: 'Overseas square-photo instructions (50.8 × 50.8 mm).',
  },
  {
    id: 'in-application-booklet',
    country: 'India',
    authority: 'Passport Seva',
    title: 'India — Passport Seva application instructions',
    url: 'https://portal4.passportindia.gov.in/Online/pdf/ApplicationformInstructionBooklet-V3.0.pdf',
    channel: 'Paper Application / Minor Photo Guidance',
    notes: 'Specified paper application / minor photo guidance (35 × 45 mm).',
  },
  {
    id: 'us-state-passport',
    country: 'USA',
    authority: 'U.S. Department of State',
    title: 'USA — State Department passport photos',
    url: 'https://travel.state.gov/en/passports/apply/help/photos.html',
    channel: 'Printed Passport Application',
    notes: 'Exact 2 × 2 inches (50.8 × 50.8 mm); head height 25–35 mm.',
  },
  {
    id: 'us-visa-digital',
    country: 'USA',
    authority: 'U.S. Department of State',
    title: 'USA — visa digital image requirements',
    url: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html',
    channel: 'DS-160 / Online Visa Portal',
    notes: '600 × 600 px to 1200 × 1200 px square JPEG.',
  },
  {
    id: 'uk-printed',
    country: 'United Kingdom',
    authority: 'GOV.UK / HM Passport Office',
    title: 'United Kingdom — printed photo rules',
    url: 'https://www.gov.uk/photos-for-passports/photo-requirements',
    channel: 'Printed Passport Application',
    notes: '35 × 45 mm; head height 29–34 mm.',
  },
  {
    id: 'uk-digital',
    country: 'United Kingdom',
    authority: 'GOV.UK / HM Passport Office',
    title: 'United Kingdom — digital passport photos',
    url: 'https://www.gov.uk/photos-for-passports',
    channel: 'Online Passport Application',
    notes: 'At least 600 × 750 px; unedited digital submission rules apply.',
  },
  {
    id: 'ca-passport',
    country: 'Canada',
    authority: 'Immigration, Refugees and Citizenship Canada (IRCC)',
    title: 'Canada — passport photos',
    url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html',
    channel: 'Printed Passport Application',
    notes:
      '50 × 70 mm; chin-to-crown 31–36 mm. Canada may require a commercial photographer, professional printing and photographer/date stamp on the back.',
  },
  {
    id: 'au-passport',
    country: 'Australia',
    authority: 'Australian Passport Office',
    title: 'Australia — passport photo guidelines',
    url: 'https://www.passports.gov.au/PhotoGuidelines',
    channel: 'Passport Application',
    notes:
      'Permitted ranges: 35–40 mm wide × 45–50 mm high; crown-to-chin 32–36 mm. Check media requirements.',
  },
  {
    id: 'de-schengen-india',
    country: 'Germany',
    authority: 'German Missions in India',
    title: 'Germany — Schengen visa guidance in India',
    url: 'https://india.diplo.de/in-en/service/schengen-visa-faq-2610538',
    channel: 'Schengen Visa Application (India)',
    notes: '35 × 45 mm; face coverage around 70–80%.',
  },
  {
    id: 'jp-mofa',
    country: 'Japan',
    authority: 'Ministry of Foreign Affairs of Japan (MOFA)',
    title: 'Japan — Ministry of Foreign Affairs',
    url: 'https://www.mofa.go.jp/mofaj/toko/passport/ic_photo.html',
    channel: 'IC Passport Application',
    notes: '35 × 45 mm.',
  },
  {
    id: 'sg-ica',
    country: 'Singapore',
    authority: 'Immigration & Checkpoints Authority (ICA)',
    title: 'Singapore — ICA photo guidelines',
    url: 'https://www.ica.gov.sg/photo-guidelines',
    channel: 'Online ICA Application',
    notes: 'Digital requirement 400 × 514 px.',
  },
  {
    id: 'cn-visa',
    country: 'China',
    authority: 'Chinese Visa Application Service Center',
    title: 'China — visa application service centre',
    url: 'https://www.visaforchina.cn/',
    channel: 'Visa Paper Photo',
    notes: '33 × 48 mm paper visa photo.',
  },
];
