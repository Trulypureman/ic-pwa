/**
 * App entry point.
 *
 * Each module sets up its own screen in init(). The order below matches the
 * original single-file app, so start-up behaviour is identical.
 */
import './styles/app.css';

import { init as ic_copy } from './features/ic-copy/ic-copy';
import { init as incoming } from './app/incoming';
import { init as crop } from './core/crop';
import { init as qr_poster } from './features/qr-poster/qr-poster';
import { init as nav } from './core/nav';
import { init as to_pdf } from './features/to-pdf/to-pdf';
import { init as hours } from './features/home/hours';
import { init as stamp } from './features/stamp/stamp';
import { init as name_tag } from './features/name-tag/name-tag';
import { init as unlock } from './features/unlock/unlock';
import { init as collage } from './features/collage/collage';
import { init as passport } from './features/passport/passport';
import { init as resize } from './features/resize/resize';
import { init as pdf_tools } from './features/pdf-tools/pdf-tools';
import { init as scanner } from './features/to-pdf/scanner';
import { init as theme } from './features/home/theme';
import { init as easter_eggs } from './features/home/easter-eggs';
import { init as start } from './app/start';
import { init as enhance } from './app/enhance';
import { init as scene } from './app/scene';
import { init as homeLayout } from './app/home-layout';
import { init as qrMaker } from './features/qr-poster/qr-maker';
import { init as labels } from './features/labels/labels';
import { init as staffOrders } from './features/staff/orders';
import { init as staffCombine } from './features/staff/combine';
import { init as staff } from './features/staff/staff';

ic_copy();
incoming();
crop();
qr_poster();
// staff tools first, then staff mode itself; both before nav(), so links already need the code
staffOrders();
staffCombine();
staff();
nav();
to_pdf();
hours();
stamp();
name_tag();
unlock();
collage();
passport();
resize();
pdf_tools();
scanner();
theme();
easter_eggs();
start();
enhance();
homeLayout(); // after enhance(): lays out Home and the tab bar
scene(); // the stationery world behind every screen
qrMaker();
labels(); // added in v2.1, after the original start-up order
