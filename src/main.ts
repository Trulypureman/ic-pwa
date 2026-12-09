/**
 * App entry point.
 *
 * Each module sets up its own screen in init(). The order below matches the
 * original single-file app, so start-up behaviour is identical.
 */
import './styles/app.css';

import { init as ic_copy } from './features/ic-copy/ic-copy';
import { init as incoming } from './core/incoming';
import { init as crop } from './core/crop';
import { init as output } from './core/output';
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
import { init as qrMaker } from './features/qr-poster/qr-maker';

ic_copy();
incoming();
crop();
output();
qr_poster();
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
qrMaker();
