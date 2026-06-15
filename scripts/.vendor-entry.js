
import jQuery from "jquery";
window.jQuery = window.$ = jQuery;

import "bootstrap";
import * as bootstrap from "bootstrap";
window.bootstrap = bootstrap;

import { Chart, registerables } from "chart.js";
Chart.register(...registerables);
window.Chart = Chart;

import * as XLSX from "xlsx";
window.XLSX = XLSX;

import JSZip from "jszip";
window.JSZip = JSZip;

import DataTable from "datatables.net-bs5";
import "datatables.net-buttons-bs5";
import "datatables.net-buttons/js/buttons.html5.js";
import "datatables.net-buttons/js/buttons.print.js";
import "datatables.net-fixedheader-bs5";
window.DataTable = DataTable;

import * as supabaseJs from "@supabase/supabase-js";
window.supabase = supabaseJs;
