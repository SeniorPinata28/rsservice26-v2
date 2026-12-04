import Header from '../../components/Header';
import Footer from '../../components/Footer';
import '../contact/contact.css';
import {services} from '../../data';
import {branches} from '../../lib/branch-contacts';
import BookingClient from './BookingClient';

export default async function Page({searchParams}){
 const query=await searchParams;
 const initialService=services.find(service=>service.name===query?.service)?.name||'';
 const initialCity=branches.find(branch=>branch.city===query?.city)?.city||'';
 return <><Header/><main className="main rs-interior"><BookingClient initialService={initialService} initialCity={initialCity}/></main><Footer/></>;
}
