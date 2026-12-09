import { Info } from 'lucide-react';
import { Card, PageTitle } from '../ui';
import { OfficialLinks } from '../links';

export default function About() {
  return (
    <div className="max-w-3xl space-y-4">
      <PageTitle icon={Info} title="About this prototype" subtitle="GENCHI Market Intelligence turns store observations recorded by a KUROKO into structured retail research." />
      <Card title="What it is">
        <div className="space-y-3 text-sm leading-relaxed text-slate-700">
          <p>A business customer defines a research mission with target stores. The KUROKO records what is on the shelf (price, pack size, stock, placement, promotions) with photographs. The application compares the figures, calculates price per standard unit and availability, and produces a structured report that can be exported as CSV or printed.</p>
          <p>It was created by Gunti Ravi Kumar during a self-directed internship at toraru Co., Ltd. as an independent prototype. It is not an official toraru or GENCHI product, and the stores, brands and prices shown in the demonstration data are fictional.</p>
          <p>Everything you enter is saved in this browser only. It is not sent anywhere and is not shared with other devices.</p>
        </div>
      </Card>
      <Card title="About toraru and GENCHI" subtitle="Official channels of toraru Co., Ltd.">
        <p className="mb-3 text-sm text-slate-700">GENCHI is the service by toraru Co., Ltd. in which a local KUROKO acts on behalf of a remote requester. For the real service, please visit the official pages.</p>
        <OfficialLinks />
      </Card>
    </div>
  );
}
