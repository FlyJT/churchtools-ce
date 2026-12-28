/***********************************************************
 * StatisticView – Flot entfernt, Chart.js integriert
 * ES5-kompatibel, jQuery 3.x / PHP-sicher
 ***********************************************************/

/* =========================================================
   Chart-Helper (ES5!)
   ========================================================= */

function renderPieChartES5(canvasId, data) {
    var canvas = document.getElementById(canvasId);
    if (!canvas) return;
    var total = 0;
    for (var i = 0; i < data.length; i++) {
        total += Number(data[i].data) || 0;
    }
    // Eigenes Chart.js-Plugin zur Beschriftung
    // Keine zusätzliche Bibliothek erforderlich.
    var pieLabels = {
        id: "ctPieLabels",
        afterDatasetsDraw: function(chart) {
            var ctx = chart.ctx;
            var meta = chart.getDatasetMeta(0);
            if (!meta || !meta.data) return;
            ctx.save();
            ctx.font = "bold 12px Arial";
            ctx.fillStyle = "#333333";
            ctx.textBaseline = "middle";
            for (var i = 0; i < meta.data.length; i++) {
                var value = Number(data[i].data) || 0;
                if (value <= 0 || total <= 0) continue;
                var arc = meta.data[i];
                var angle = (arc.startAngle + arc.endAngle) / 2;
                var radius = arc.outerRadius + 12;
                var x = arc.x + Math.cos(angle) * radius;
                var y = arc.y + Math.sin(angle) * radius;
                var percent = Math.round(value / total * 100);
                var label = value + " (" + percent + "%)";
                ctx.textAlign = Math.cos(angle) >= 0 ? "left" : "right";
                ctx.fillText(label, x, y);
            }
            ctx.restore();
        }
    };
    new Chart(canvas, {
        type: "pie",
        data: {
            labels: data.map(function(d) {return d.label;}),
            datasets: [{data: data.map(function(d) {return d.data;})}]
        },
        options: {
            responsive: false,
            layout: {padding: 45},
            plugins: {legend: {display: false},
                      tooltip: {callbacks: {label: function(ctx) {
                                var v = ctx.raw;
                                var p = total
                                    ? ((v / total) * 100).toFixed(1)
                                    : 0;
                                return ctx.label + " (" + p + "%)";
                                }}}
            }
        },
        plugins: [pieLabels]
    });
}

function renderLineChartES5(canvasId, datasets) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || canvas.tagName !== "CANVAS") {
        return;
    }
    // Bereits vorhandenes Chart entfernen
    var existingChart = Chart.getChart(canvas);
    if (existingChart) existingChart.destroy();
    var ctx = canvas.getContext("2d");
    if (!ctx) {
        console.error("Canvas-Kontext nicht verfügbar:", canvasId);
        return;
    }
    new Chart(ctx, {
    type: "line",
    data: {
      datasets: datasets.map(function (ds) {
        return {
          label: ds.label,
          data: ds.data.map(function (p) {
            return { x: p[0], y: p[1] };
          }),
          tension: 0.2
        };
      })
    },
    options: {
      parsing: false,
      scales: {
        x: { type: "linear", ticks: { precision: 0 } },
        y: { beginAtZero: true }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// Constructor
function StatisticView() {
//  StandardTableView.call(this);
  CDBStandardTableView.call(this);
  //PersonView.call(this);
  this.name="StatisticView";
}

//Temp.prototype = StandardTableView.prototype;
Temp.prototype = PersonView.prototype;
StatisticView.prototype = new Temp();

function getStatisticView() {
  return new StatisticView();
}

// ❌ Flot nicht mehr nötig
StatisticView.prototype.getNeededJSFiles = function () {
  return [];
};

/**
 * Zentrale Übergabe eines Statistikfilters an die Personenliste.
 *
 * @param {StatisticView} statisticView
 * @param {string} filterType
 * @param {string|number|Object} filterValue
 */
function cdb_applyStatisticFilter(statisticView, filterType, filterValue) {
  // Zuerst zur Personenansicht wechseln
  churchInterface.setCurrentView(personView);
  // Personenfilter zurücksetzen
  personView.clearFilter();
  
  // Vorhandene Statistikfilter gezielt übernehmen
  // Multiselect-Objekte nicht zwischen Views teilen.
  var source = statisticView.filter;
  if (source["filterMeine Gruppen"] != null) {
      personView.filter["filterMeine Gruppen"] =
          source["filterMeine Gruppen"];
  }
  // Filter nach Typ setzen
  switch (filterType) {
      case "status":
          personView.makeMasterDataMultiselectFilter("Status", null, masterData.status);
          personView.filter["filterStatus"].selected = [String(filterValue)];
          break;
      case "station":
          personView.makeMasterDataMultiselectFilter("Station", null, masterData.station);
          personView.filter["filterStation"].selected = [String(filterValue)];
          break;
      case "geschlecht":
          personView.filter["filterGeschlecht"] = String(filterValue);
          break;
      case "familienstand":
          personView.filter["filterFamilienstatus"] = String(filterValue);
          break;
      case "age":
          personView.filter["ageFrom"] = Number(filterValue.min);
          personView.filter["ageTo"] = Number(filterValue.max);
          personView.filter["onlyLiving"] = true;
          break;
      case "year":
          personView.filter["filterDates"] = filterValue.field;
          personView.filter["dateAfter"] = "01.01." + filterValue.year;
          personView.filter["dateBefore"] = "31.12." + filterValue.year;
          break;
      default:
          console.warn("Unbekannter Statistikfilter:",filterType);
          return;
  }
  $("#ageFrom").val(personView.filter["ageFrom"] || "");
  $("#ageTo").val(personView.filter["ageTo"] || "");
  personView.renderList();
}

StatisticView.prototype.renderMasterDataStatistic = function(divid, masterDatafield, id_name) {
  var t=this;
  var rows = [];
  var desc = masterData.masterDataTables[masterDatafield];
  var res = {};
  var summe = 0;

  each(allPersons, function (k, a) {
    if (t.checkFilter(a)) {
      if (res[a[id_name]] == null) res[a[id_name]] = 0;
      res[a[id_name]]++;
      summe++;
    }
  });

  var data = [];
  rows.push("<small><table cellpadding='2'>");
  var count=churchcore_countObjectElements(masterData[desc.shortname]);
  each(churchcore_sortMasterData(masterData[desc.shortname]), function(k, a) {
    if (res[a.id]!=null) {
      rows.push("<tr><td width=50%>"+a.bezeichnung+"<td>");
      rows.push("<a href=\"#\" id=\""+divid+"\" val=\""+a.id+"\">"+res[a.id]+"</a><td>"+Math.round(100*res[a.id]/summe)+"%");
      data.push({ label:a.bezeichnung.trim(13), data: res[a.id] });
    }
    else if (count<20) {
      rows.push("<tr><td width=50%>"+a.bezeichnung+"<td>");
      rows.push("0<td>0%");
    }
  });
  rows.push("<tr bgcolor=\"#e7eef4\"><td><i>"+_("sum")+"</i><td><i>"+summe+"</i><td>");
  rows.push("</table></small>");
  if (this.filter["showTables"]==null) rows= new Array();
  var name=desc.bezeichnung;
  if (masterData.fields!=null)
  each(masterData.fields, function(k,m) {
    if (m.fields!=null) {
      each(m.fields, function(i,n) {
        if (n.selector==desc.shortname) {
          name=n.text;
          return false;
        }
      });
    }
  });
  rows.unshift("<b>"+name+"</b>");
  if (this.filter["showCharts"] == 1) rows.push('<canvas id="'+divid+'_graph" width="350" height="350"></canvas>');
  rows.push('<hr style="border:0; border-top:5px solid #aeb8c2; margin:25px 0 15px 0;">');
  $("#"+divid).html(rows.join(""));
  if (this.filter["showCharts"] == 1) renderPieChartES5(divid + "_graph", data);
  
};

function sortObj(theObj, idx){
  var sortable = [];
  for(var i in theObj){
    sortable.push([i, theObj[i]]);
  }
  sortable.sort(function(a,b) {
    return a[idx] - b[idx];
  });
  return dojo.map(sortable,function(elm){ return elm[0]; });
}

StatisticView.prototype.renderYearStatistic = function(datefield, name) {
  var t=this;
  var obj=new Array();
  var rows = new Array();
  var currentDate= new Date().getFullYear();
  var dataAvailable=false;
  each(allPersons, function(k,a) {
    if ((a[datefield]!=null) && (t.checkFilter(a))) {
      dataAvailable=true;
      d=a[datefield].toDateEn().getFullYear();
      if (d<currentDate-6) d=currentDate-6;
      if (obj[d]==null)
        obj[d]=0;
      obj[d]=obj[d]+1;
    }
  });
  if (dataAvailable) {
    rows.push("<b>"+name+"</b>");
    rows.push('<small><table cellpadding="2">');
    summe=0;
    each(obj,function(k,a) {
      if (a!=null) {
        if (k==currentDate-6)
          k="<="+k;
        rows.push("<tr><td width=60%>"+k+"<td><a href=\"#\" id=\"datefilter"+datefield+"\" val=\""+k+"\">"+a+"</a>");

        summe=summe+a;
      }
    });
    rows.push("<tr bgcolor=\"#e7eef4\"><td><i>"+_("sum")+"</i><td><i>"+summe+"</i>");
    rows.push("</table></small>");
  }
  return rows.join("");
};

StatisticView.prototype.renderAgeGroups = function() {
  var t=this;
  // Altersgruppen
  var rows=new Array();
  res=new Array();
  summe=0; summealter=0;
  each(allPersons, function(k,a) {
    if (t.checkFilter(a)) {
      if (a.geburtsdatum!=null&&a.gestorbendatum==null) {
        y=a.geburtsdatum.toDateEn().getAgeInYears().num;
        summealter=summealter+y;
        y=Math.floor(y/10);
        if (res[y]==null) res[y]=0;
        res[y]=res[y]+1;
        summe=summe+1;
      }
    }
  });
  rows.push("<b>Altersgruppen</b>");
  rows.push('<small><table cellpadding="2">');
  each(res, function(k, a) {
      if (a != null) {
          var minAge = parseInt(k, 10) * 10;
          var maxAge = minAge + 9;
          rows.push(
              '<tr>' +
              '<td width="50%">' + minAge + '-' + maxAge + '</td>' +
              '<td><a href="#" class="ct-age-filter" ' +
              'data-min-age="' + minAge + '" ' +
              'data-max-age="' + maxAge + '">' +
              a + '</a></td>' +
              '<td>' + Math.round(a / summe * 1000) / 10 + '%</td>' +
              '</tr>'
          );
      }
  });
  rows.push("<tr><td><i>"+_("sum")+"/Mittel</i><td><i>"+summe+"</i><td><i>"+Math.round(10*summealter/summe)/10+"J.</i>");
  rows.push("</table></small>");
  return rows.join("");
};

StatisticView.prototype.messageReceiver = function (message) {
  if (message === "allDataLoaded") {
    if (churchInterface.getCurrentView() == null) {
      churchInterface.setCurrentView(this);
    }
    this.renderList();
  }
};

StatisticView.prototype.renderList = function() {
  var t=this;
  if (!personView.searchablesLoaded) {
    personView.searchablesLoaded="load data";
    cdb_loadSearch(function() {
      personView.searchablesLoaded=true;
      t.renderList();
    });
    $("#cdb_content").html(form_renderImage({src:"loading.gif"}));
    return;
  }

  t.createMultiselect("Status", f("status_id"), masterData.status);
  if (masterData.fields.f_category.fields.station_id!=null)
    t.createMultiselect("Station", f("station_id"), masterData.station);
  t.createMultiselect("Bereich", f("bereich_id"), masterData.auth.dep);

  this.filter["showTables"]=1;
  this.filter["showCharts"]=1;

  var rows = new Array();
  // Es soll mindestes Tabelle oder Charts gezeigt werden!
  if ((this.filter["showTables"]==null) && (this.filter["showCharts"]==null)) {
    this.filter["showTables"]=true;
    this.renderFilter();
  }

  // Kategorienstatistiken, hier werden nur DIVs erzeugt, die dann unten gefuellt werden.
  rows.push("<table cellpadding=\"5\"><tr><td style=\"vertical-align:top;\" valign=\"top\" width=\"30%\">");
  if (this.getFilter("showTables")==1) {
    rows.push(this.renderAgeGroups());

    // Jahresstatistiken
    rows.push(this.renderYearStatistic("erstkontakt", "Erstkontakt"));
    rows.push(this.renderYearStatistic("zugehoerig", "Zugeh&ouml;rig"));
    rows.push(this.renderYearStatistic("eintrittsdatum", "Mitglied seit"));
    rows.push(this.renderYearStatistic("austrittsdatum", "Ausgetreten in"));
    rows.push(this.renderYearStatistic("taufdatum", "Getauft"));
    rows.push(this.renderYearStatistic("hochzeitsdatum", "Hochzeit"));
  }
  rows.push('<div id="statsfilterStatus" name="status_id" arr="'+1+'"></div>');
  if (masterData.fields.f_category.fields.station_id!=null)
    rows.push('<div id="statsfilterStation" name="station_id" arr="'+2+'"></div>');
  rows.push('<div id="statsfilterGeschlecht" name="geschlecht_no" arr="'+4+'"></div>');
  rows.push('<div id="statsfilterFamilienstatus" name="familienstand_no" arr="'+6+'"></div>');
  //rows.push('<div id="statsfilterNationalitaet" name="nationalitaet_id" arr="'+13+'"></div>');

  // Gruppenstatistiken
  rows.push("<td valign=\"top\" style=\"vertical-align:top;\" width=\"70%\">");

  // Gruppen mit Statistikwunsch
  grps=new Object();
  dataAvailable=false;
  current_year=new Date().getFullYear();
  how_many_years=2;

  each(allPersons, function(k,a) {
    if ((a.gruppe!=null) && (t.checkFilter(a)))  {
      each(a.gruppe, function(i,b) {
        if ((masterData.groups[b.id].instatistik_yn==1) && ((b.leiter>=0) && (b.leiter<=2) || (b.leiter==4))) {
          dataAvailable=true;
          if (grps[b.id]==null) grps[b.id]=new Array();
          if (b.d==null)
            y=current_year-how_many_years;
          else {
            y=b.d.toDateEn().getFullYear();
            if (y<current_year-how_many_years) y=current_year-how_many_years;
          }
          if (grps[b.id][y]==null) grps[b.id][y]=0;
          grps[b.id][y]=grps[b.id][y]+1;
        }
      });
    }
  });
  if (dataAvailable) {
    rows.push("<b>Gruppen mit Statistik</b>");
    rows.push("<small><table cellpadding=\"2\">");
    rows.push("<tr bgcolor=\"#e7eef4\"><td><i>Gruppe</i><td width=10%><=");
    for (i=current_year-how_many_years;i<=current_year;i++) {
      rows.push("<i>"+i+"</i><td width=10%>");
    }
    // Summenspalte
    rows.push("<i>"+_("sum")+"</i>");
    each(masterData.groups, function(k,a) {
      if (grps[a.id]!=null) {
        rows.push("<tr><td>"+a.bezeichnung+"<td>");
        summe=0;
        for (i=current_year-how_many_years;i<=current_year;i++) {
          if (grps[a.id][i]!=null) {
            rows.push(grps[a.id][i]);
            summe=summe+grps[a.id][i];
          }
          rows.push("<td>");
        }
        rows.push(summe);
      }
    });
    rows.push("</table></small>");
  }

  // Alle Distrikte kummuliert
  grps=new Object();
  sumGruppentyp=new Object();

  each(allPersons, function(k,a) {
    if ((a.gruppe!=null) && (t.checkFilter(a)))  {
      var gruppentyp = new Object();
      each(a.gruppe, function(i,b) {
        // Nur wenn Teilnehmer, Mitarbeiter, Leiter und Co-Leiter
        if (((b.leiter>=0) && (b.leiter<=2)) || (b.leiter==4)) {

          // Hole Daten in grps-Array f�r Details
          if (grps[b.id]==null) grps[b.id]=new Array();
          if (b.d==null)
            y=current_year-how_many_years;
          else {
            y=b.d.toDateEn().getFullYear();
            if (y<current_year-how_many_years) y=current_year-how_many_years;
          }
          if (grps[b.id][y]==null) grps[b.id][y]=0;
          grps[b.id][y]=grps[b.id][y]+1;

          // Merke mir nun, in welchen Gruppentypen die Person ist.
          var gruppentyp_id = masterData.groups[b.id].gruppentyp_id;
          if (gruppentyp[y]==null) gruppentyp[y]=new Object();
          if (gruppentyp[y][gruppentyp_id]==null)
            gruppentyp[y][gruppentyp_id]=true;
        }
      });
      each(gruppentyp, function(k,a) {
        if (sumGruppentyp[k]==null)
          sumGruppentyp[k]=new Object();
        each(a, function(i,b) {
          if (sumGruppentyp[k][i]==null)
            sumGruppentyp[k][i]=0;
          sumGruppentyp[k][i]=sumGruppentyp[k][i]+1;
        });
      });
    }
  });

  each(masterData.groupTypes, function(i,b) {
    res=null;
    if (masterData.groups!=null) {
      each(masterData.groups, function(k,a) {
        if ((a.gruppentyp_id==b.id) && (a.distrikt_id!=null)) {
          for (i=current_year-how_many_years;i<=current_year;i++) {
            if ((grps[a.id]!=null) && (grps[a.id][i]!=null)) {
              if (res==null) res=new Object();
              if (res[a.distrikt_id]==null) res[a.distrikt_id]=new Array();
              if (res[a.distrikt_id][i]==null)
                res[a.distrikt_id][i]=0;

              res[a.distrikt_id][i]=res[a.distrikt_id][i]+grps[a.id][i];
            }
          }
        }
      });
    }
    if (res!=null) {
      rows.push("<b>"+f("distrikt_id")+": "+f("gruppentyp_id")+" "+b.bezeichnung+"</b>");
      rows.push("<small><table cellpadding=\"2\"><tr bgcolor=\"#e7eef4\"><td><i>"+f("distrikt_id")+"</i><td width=10%><=");
      for (i=current_year-how_many_years;i<=current_year;i++) {
        rows.push("<i>"+i+"</i><td width=10%>");
      }
      rows.push("<i>"+_("sum")+"</i>");
      each(res, function(k,a) {
        summe=0;
        rows.push("<tr><td>"+(masterData.districts[k]!=null
                                  ?masterData.districts[k].bezeichnung
                                  :'<font color="red">DistriktId:'+k+'</font>')+"<td>");
        for (i=current_year-how_many_years;i<=current_year;i++) {
          if (a[i]!=null) {
            rows.push(a[i]);
            summe=summe+a[i];
          }
          rows.push("<td>");
        }
        rows.push(summe);
      });

      rows.push("<tr bgcolor=\"#e7eef4\"><td><i>"+_("sum")+"</i><td>");
      summe=0;
      for (k=current_year-how_many_years;k<=current_year;k++) {
        if ((sumGruppentyp[k]!=null) && (sumGruppentyp[k][b.id]!=null)) {
          rows.push(sumGruppentyp[k][b.id]);
          summe=summe+sumGruppentyp[k][b.id];
        }
        rows.push("<td>");
      }
      rows.push(summe);
      rows.push("</table></small>");
    }
  });

  rows.push("</table>");
  rows.push('<div id="yearStats" style="width:800px;height:500px;"></div><div id="yearStats_hover"></div><div id="yearStats_choices"></div>');

  $("#cdb_content").html(rows.join(""));

  // Personenzahlen mit vorhandener Filterlogik berechnen
  personView.updateFilterStatus();
  // Filterstatus in der Statistik anzeigen
  personView.renderFilterStatus(
      personView.filteredPersonCount,
      personView.totalPersonCount,
      "#ct-statistic-filter-status"
  );

  $("#cdb_content div").each(function(k,a) {
      var id = $(this).attr("id");
      // Nur DIV-Elemente mit gültiger ID prüfen
      if (typeof id === "string" && id.indexOf("statsfilter") === 0) {
          t.renderMasterDataStatistic(id, $(this).attr("arr"), $(this).attr("name"));
      }
  });
  
  // Zentrale Verarbeitung sämtlicher Statistiklinks
  $("#cdb_content")
    .off("click.ctStatisticFilter")
    .on("click.ctStatisticFilter", "a", function(e) {
        var link = $(this);
        var id = link.attr("id") || "";
        var value = link.attr("val");
        var filterType = null;
        var filterValue = null;
        // Altersgruppen
        if (link.hasClass("ct-age-filter")) {
            filterType = "age";
            filterValue = {
                min: parseInt(link.attr("data-min-age"), 10),
                max: parseInt(link.attr("data-max-age"), 10)
            };
            if (isNaN(filterValue.min) ||
                isNaN(filterValue.max)) {
                e.preventDefault();
                return;
            }
        }
        // Jahresstatistiken
        else if (id.indexOf("datefilter") === 0) {
            filterType = "year";
            filterValue = {
                field: id.substring(10),
                year: value
            };
        }
        else if (id === "statsfilterStatus") {filterType = "status"; filterValue = value;}
        else if (id === "statsfilterStation") {filterType = "station"; filterValue = value;}
        else if (id === "statsfilterGeschlecht") {filterType = "geschlecht"; filterValue = value;}
        else if (id === "statsfilterFamilienstatus") {filterType = "familienstand"; filterValue = value;}
        if (filterType === null) return;
        e.preventDefault();
        cdb_applyStatisticFilter(t, filterType, filterValue);
    });

  if (this.getFilter("showCharts")==1) {
    var res=new Object();
    each(allPersons, function(k,a) {
      if (t.checkFilter(a)) {
        each(masterData.fields.f_church.fields, function (b,i) {
          if (i["type"]=="date") {
            n=i["sql"];
            if (a[n]!=null && a[n].toDateEn().getFullYear()>1004) {
              if (res[n]==null) res[n]=new Array();
              var y=a[n].toDateEn().getFullYear();
              if (y>=7000) y=y-7000;
              if (res[n][y]==null)
                res[n][y]=0;
              res[n][y]++;
            }
          }
        });
      }
    });

    datasets=new Array();
    each(res, function(i,b) {
      data_=new Array();
      each(b, function(k,a) {
        if ((a!=null)&& (a>0)) {
          data_.push([k,a]);
        }
      });
      datasets.push({label:i, data:data_});
    });

    var choiceContainer = $("#yearStats_choices");
    each(datasets, function(key, val) {
        choiceContainer.append('<br/><input type="checkbox" name="' + key +
                               '" checked=true id="id' + key + '">' +
                               '<label for="id' + key + '">'
                                + val.label + '</label>');
    });
    function plotAccordingToChoices() {
      var data = [];

      choiceContainer.find("input:checked").each(function () {
          var key = $(this).attr("name");
          if (key && datasets[key]) {
              data.push(datasets[key]);
          }
      });

      if (data.length > 0)
        renderLineChartES5("yearStats", datasets);
    }


    choiceContainer.find("input").click(plotAccordingToChoices);
    $("#yearStats").on("plothover", function(event, pos, obj) {
      if (!obj) return;
      $("#yearStats_hover").html('<span style="font-weight: bold; color: '+obj.series.color+'">'+obj.series.label+'</span>');
    });

    plotAccordingToChoices();
  }
};
