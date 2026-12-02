import React, { useState } from 'react';
import { Store, MapPin, Clock, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, Badge, LinkButton } from '../ui';
import { getId } from '../../utils/customer';
export default function ShopCard({shop}){
 const [broken,setBroken]=useState(false);const image=shop.shopPhotoUrl||shop.photoUrl;
 return <Card as="article" className="overflow-hidden flex flex-col"><div className="h-36 bg-gradient-to-br from-primary-50 via-white to-coral-50/70 border-b border-primary-100 flex items-center justify-center">{image&&!broken?<img src={image} alt={shop.shopName} loading="lazy" onError={()=>setBroken(true)} className="w-full h-full object-cover"/>:<Store size={42} strokeWidth={1.25} className="text-primary-600"/>}</div><div className="p-6 flex flex-col grow"><div className="flex flex-wrap gap-2 mb-4"><Badge tone="primary">{shop.shopCategory||'Local shop'}</Badge>{shop.verificationStatus==='APPROVED'&&<Badge tone="green">Verified shop</Badge>}</div><h2 className="text-lg font-bold"><Link to={`/shops/${getId(shop)}`}>{shop.shopName}</Link></h2><p className="text-sm text-slate-500 flex items-start gap-2 mt-3"><MapPin size={16} className="shrink-0 mt-1"/>{[shop.address,shop.pincode].filter(Boolean).join(', ')||'Address not listed'}</p>{shop.openingHours&&<p className="text-sm text-slate-500 flex items-center gap-2 mt-2"><Clock size={16}/>{shop.openingHours}</p>}{shop.description&&<p className="text-sm text-slate-600 mt-4 line-clamp-2">{shop.description}</p>}<div className="mt-auto pt-6"><LinkButton to={`/shops/${getId(shop)}`} variant="secondary" block icon={Package}>View Catalog & Contact Shop</LinkButton></div></div></Card>;
}
