import Footer from '../../components/Footer';
import Header from '../../components/Header';
import ServicesBrowser from './ServicesBrowser';

export default function Page(){
  return <><Header/><main className="main rs-interior">
    <section className="hero rs-interior-hero"><h1>Услуги и цены</h1><p>Диагностика, обслуживание и ремонт автомобилей разных марок. Менеджер уточнит стоимость перед работами.</p></section>
    <ServicesBrowser/>
  </main><Footer/></>;
}
