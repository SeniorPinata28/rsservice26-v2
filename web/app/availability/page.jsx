import Header from '../../components/Header';
import Footer from '../../components/Footer';
import './availability.css';
import AvailabilityClient from './AvailabilityClient';

export default async function Page({searchParams}){
  const params=await searchParams;
  const initialQuery=typeof params?.q==='string'?params.q.trim():'';
  const startWithVin=params?.mode==='vin';
  return <><Header/><AvailabilityClient initialQuery={initialQuery} startWithVin={startWithVin}/><Footer/></>
}
