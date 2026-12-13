// QR Studio — Google Apps Script backend
// Paste into script.google.com. Set SHEET_ID on line 6.

const SHEET_ID    = 'YOUR_SHEET_ID_HERE';
const SHEET_SCANS = 'Scans';
const SHEET_QRS   = 'QR_Codes';

function doGet(e) {
  const action = e.parameter.action, id = e.parameter.id;
  const cb = e.parameter.callback, pl = e.parameter.payload;

  if (cb && pl) {
    try {
      const req = JSON.parse(decodeURIComponent(pl));
      let res = {};
      if (req.action === 'list')     res = { success: true, qrs: listQRs() };
      if (req.action === 'getStats') res = { success: true, stats: getStats(req.id) };
      return ContentService.createTextOutput(cb+'('+JSON.stringify(res)+')').setMimeType(ContentService.MimeType.JAVASCRIPT);
    } catch (err) {
      return ContentService.createTextOutput(cb+'({"success":false})').setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
  }

  if (action === 'getUrl' && id) {
    const url = getFinalUrl(id);
    return ContentService.createTextOutput(JSON.stringify({ success: !!url, url: url || null })).setMimeType(ContentService.MimeType.JSON);
  }
  if (action === 'list') {
    return ContentService.createTextOutput(JSON.stringify({ success: true, qrs: listQRs() })).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok', version: '3.1' })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.action === 'logScan') { logScan(d.id,d.ip,d.ua,d.device,d.os,d.browser,d.city||'',d.region||'',d.country||''); return jsonResp({success:true}); }
    if (d.action === 'create')  { saveQR(d.id,d.url,d.label||'',d.campaign||''); return jsonResp({success:true}); }
    if (d.action === 'update')  { updateQR(d.id,d.url,d.label); return jsonResp({success:true}); }
    if (d.action === 'list')    return jsonResp({success:true, qrs:listQRs()});
    if (d.action === 'getStats') return jsonResp({success:true, stats:getStats(d.id)});
    return jsonResp({success:false, error:'Unknown action'});
  } catch (err) { return jsonResp({success:false, error:err.toString()}); }
}

function getFinalUrl(id) {
  const sheet = getOrCreate(SHEET_QRS,['ID','Final URL','Label','Campaign','Created At','Active','Scan Count']);
  const data = sheet.getDataRange().getValues();
  for (var i=1; i<data.length; i++) { if (String(data[i][0])===String(id) && data[i][5]!==false) return String(data[i][1]); }
  return null;
}

function logScan(id,ip,ua,device,os,browser,city,region,country) {
  const sheet = getOrCreate(SHEET_SCANS,['Timestamp','QR ID','IP','Device','OS','Browser','City','Region','Country','User Agent']);
  var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  sheet.appendRow([ts,id,ip,device,os,browser,city,region,country,(ua||'').substring(0,200)]);
  try {
    var qs = getOrCreate(SHEET_QRS,[]);
    var qd = qs.getDataRange().getValues();
    for (var i=1; i<qd.length; i++) { if (String(qd[i][0])===String(id)) { qs.getRange(i+1,7).setValue((parseInt(qd[i][6])||0)+1); break; } }
  } catch (_) {}
}

function saveQR(id,url,label,campaign) {
  const sheet = getOrCreate(SHEET_QRS,['ID','Final URL','Label','Campaign','Created At','Active','Scan Count']);
  const data = sheet.getDataRange().getValues();
  for (var i=1; i<data.length; i++) { if (String(data[i][0])===String(id)) { sheet.getRange(i+1,2).setValue(url); sheet.getRange(i+1,3).setValue(label); sheet.getRange(i+1,4).setValue(campaign); return; } }
  var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  sheet.appendRow([id,url,label,campaign,ts,true,0]);
}

function updateQR(id,url,label) {
  const sheet = getOrCreate(SHEET_QRS,[]);
  const data = sheet.getDataRange().getValues();
  for (var i=1; i<data.length; i++) { if (String(data[i][0])===String(id)) { sheet.getRange(i+1,2).setValue(url); if(label!==undefined) sheet.getRange(i+1,3).setValue(label); return; } }
}

function listQRs() {
  const sheet = getOrCreate(SHEET_QRS,[]);
  const data = sheet.getDataRange().getValues();
  var res = [];
  for (var i=1; i<data.length; i++) {
    if (data[i][0]) res.push({id:String(data[i][0]),url:String(data[i][1]),label:String(data[i][2]||''),campaign:String(data[i][3]||''),createdAt:String(data[i][4]||''),active:data[i][5]!==false,scanCount:parseInt(data[i][6])||0});
  }
  return res;
}

function getStats(id) {
  const sheet = getOrCreate(SHEET_SCANS,[]);
  if (sheet.getLastRow()<2) return {total:0,rows:[]};
  const data = sheet.getDataRange().getValues();
  var rows = [];
  for (var i=1; i<data.length; i++) {
    if (String(data[i][1])===String(id)) rows.push({timestamp:String(data[i][0]),device:String(data[i][3]||''),os:String(data[i][4]||''),browser:String(data[i][5]||''),city:String(data[i][6]||''),region:String(data[i][7]||''),country:String(data[i][8]||'')});
  }
  return {total:rows.length, rows:rows.slice(-50).reverse()};
}

function getOrCreate(name,headers) {
  var ss=SpreadsheetApp.openById(SHEET_ID), sheet=ss.getSheetByName(name);
  if (!sheet && headers.length) { sheet=ss.insertSheet(name); sheet.appendRow(headers); sheet.getRange(1,1,1,headers.length).setFontWeight('bold').setBackground('#1a1d2e').setFontColor('#ffffff'); sheet.setFrozenRows(1); }
  return sheet;
}

function jsonResp(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
