import {services} from '../data.js';
import {contactHours} from './branch-contacts.js';
import {SITE, contacts} from './telegram-transport.js';

const topics = {
  contacts: {label: 'Адреса и телефоны', answer: contacts},
  hours: {label: 'График работы', answer: `На сайте указан график ${contactHours}. График на праздники и время приёма уточните в нужном филиале.\n${SITE}/contact`},
  booking: {label: 'Как записаться?', answer: `Оставьте заявку на сайте или позвоните в нужный филиал. Менеджер подтвердит дату и время.\n${SITE}/booking`},
  parts: {label: 'Как проверить запчасть?', answer: `Проверьте деталь по артикулу на сайте. Для подбора по автомобилю укажите VIN и название детали. Наличие и совместимость подтвердит менеджер.\n${SITE}/availability`},
  prices: {label: 'Сколько стоит ремонт?', answer: `Стоимость зависит от автомобиля и объёма работ. Ориентиры по услугам опубликованы на сайте. Итоговую цену подтвердит менеджер.\n${SITE}/services`},
  brands: {label: 'Какие марки обслуживаете?', answer: `RS Service 26 — мультибрендовый автосервис. Уточните у филиала, выполняет ли он нужную работу для вашей марки и модели.\n${SITE}/contact`},
};

const priceMatches = [
  [/диагностик.*(?:ходов|подвес)|(?:ходов|подвес).*диагностик/u, 'Диагностика ходовой'],
  [/диагностик/u, 'Компьютерная диагностика'],
  [/масл/u, 'Замена масла двигателя'],
  [/(?:^|\s)то(?:\s|$)|техобслуж/u, 'Плановое техническое обслуживание'],
  [/тормоз/u, 'Тормозная система'],
  [/шиномонтаж/u, 'Шиномонтаж и балансировка'],
];

export const faqMenu = {inline_keyboard: [
  ...Object.entries(topics).map(([id, topic]) => [{text: topic.label, callback_data: `faq:${id}`}]),
  [{text: 'Начать новую заявку', callback_data: 'new'}],
]};

export function faqAnswer(id) {
  return Object.hasOwn(topics, id) ? topics[id].answer : '';
}

export function answerCommonQuestion(text) {
  const q = text.toLowerCase().replaceAll('ё', 'е').replace(/[^а-яa-z0-9\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (/график|режим работы|до скольки|со скольки|во сколько .*(?:откры|закры)|когда вы работаете|работаете ли.*(?:суббот|воскрес|выходн)/u.test(q)) return topics.hours.answer;
  if (/адрес|где (?:вы|находитесь|сервис)|как (?:доехать|проехать|позвонить)|какой (?:ваш )?номер|ваш телефон|контакты филиал/u.test(q)) return topics.contacts.answer;
  if (/какие марки|какие машины|какие автомобили|обслуживаете ли/u.test(q)) return topics.brands.answer;
  if (/как (?:мне )?записаться|где записаться|как оформить запись|можно ли записаться онлайн/u.test(q)) return topics.booking.answer;
  if (/в наличии|есть ли .*запчаст|как .*подобрать|по vin|как .*проверить.*запчаст/u.test(q)) return topics.parts.answer;
  if (/сколько (?:стоит|будет стоить)|цен[ауы]|прайс|стоимость/u.test(q)) {
    if (/коробк|акпп|мкпп|трансмисси|вариатор/u.test(q) && /масл/u.test(q)) {
      return 'Стоимость замены масла в коробке зависит от модели автомобиля, типа коробки и объёма работ. Напишите марку, модель и год, чтобы менеджер уточнил цену.';
    }
    const service = services.find(item => item.name === priceMatches.find(([pattern]) => pattern.test(q))?.[1]);
    if (service) return `${service.name} — ${service.price} по прайсу. Итоговую цену для вашего автомобиля подтвердит менеджер.\n${SITE}/services`;
    return topics.prices.answer;
  }
  return '';
}
