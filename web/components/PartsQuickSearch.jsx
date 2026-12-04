'use client';

import {useState} from 'react';

export default function PartsQuickSearch() {
  const [mode, setMode] = useState('article');
  const vin = mode === 'vin';

  return <section className="rs-quick-search" id="parts-search" aria-labelledby="quick-search-heading">
    <div className="rs-quick-intro">
      <h2 id="quick-search-heading">Найдите запчасть</h2>
      <p>По артикулу, названию или VIN автомобиля</p>
    </div>
    <div className="rs-quick-controls">
      <div className="rs-segmented" role="group" aria-label="Способ поиска">
        <button type="button" aria-pressed={!vin} onClick={() => setMode('article')}>Артикул или название</button>
        <button type="button" aria-pressed={vin} onClick={() => setMode('vin')}>VIN</button>
      </div>
      <form action="/availability" className="rs-quick-form" key={mode}>
        {vin && <input type="hidden" name="mode" value="vin"/>}
        <input className="input" name="q" required aria-label={vin ? 'VIN автомобиля' : 'Артикул или название детали'}
          placeholder={vin ? '17 символов VIN' : 'Например, фильтр масляный'}
          maxLength={vin ? 17 : 160} minLength={vin ? 17 : undefined}
          pattern={vin ? '[A-HJ-NPR-Za-hj-npr-z0-9]{17}' : undefined}
          autoCapitalize={vin ? 'characters' : 'off'} spellCheck={false}/>
        <button className="btn primary">{vin ? 'Подобрать по VIN' : 'Проверить наличие'}</button>
      </form>
    </div>
  </section>;
}
