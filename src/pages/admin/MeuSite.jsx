import PageInfo from '@/components/admin/PageInfo';
import React, { useState, useEffect, useRef } from 'react';
import { Image as ImagemIco, Sparkles, Palette, Waves, Type, LayoutList, Images, LayoutTemplate } from 'lucide-react';
import AdminLayout from '@/components/AdminLayout';
import TourDemo from '@/components/admin/TourDemo';
import { useStore } from '@/hooks/useStore';
import dataService from '@/lib/dataService';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  Y, YD, YT, TY, W, W2, BG, BD, T, T2, T3, G, R, O, Spin, Btn, Inp, Sel, Lbl, Card,
} from '@/components/design/ui';
import {
  DOMINIO_BASE, LIMITE_GALERIA,
  updateBusiness, uploadBusinessAsset, getBusiness, getBusinessPublico,
  reduzirParaTamanho, tamanhoLegivel,
  listGallery, addGalleryPhoto, updateGalleryPhoto, deleteGalleryPhoto, moveGalleryPhoto,
} from '@/lib/designService';
import SugestaoDesign from '@/components/design/SugestaoDesign';
import PaginaDeEntrada from '@/components/admin/PaginaDeEntrada';
import { prepararLogotipo } from '@/lib/prepararLogotipo';
import { useConfirmar } from '@/components/ui/Confirmar';
import { n as nicho } from '@/lib/nicho';
import { GRUPOS_FONTES, FONTES, carregarFonteGoogle } from '@/lib/fontes';

/*
 * O MEU SITE — a mesma pagina que o super admin usa para desenhar a app de
 * cliente de uma barbearia, agora dentro do painel da propria barbearia.
 *
 * O codigo abaixo veio tal e qual do super admin, para o aspeto e o
 * comportamento serem exatamente os mesmos. So muda de onde vem os dados:
 * em vez do superAdminService, que pode tocar em qualquer barbearia, usa o
 * designService, que so sabe trabalhar na barbearia de quem esta ligado.
 */

// 05/12/2026: as letras vêm de lib/fontes.js (muitas mais, por grupos).
const CAMPOS_COR=[
  {k:'bg',       l:'Fundo',              d:'o fundo de todo o site'},
  {k:'surface',  l:'Cartões',            d:'as caixas que ficam sobre o fundo'},
  {k:'elevated', l:'Menus e janelas',    d:'o que abre por cima de tudo'},
  {k:'gold',     l:'Cor da tua marca',   d:'botões, preços e destaques'},
  {k:'text',     l:'Texto',              d:'títulos e texto normal'},
  {k:'textSec',  l:'Texto mais claro',   d:'legendas e letras pequenas'},
  {k:'border',   l:'Linhas',             d:'contornos e separadores'},
]

/*
 * Os codigos de cor (#0A0807) estavam sempre a vista, um por linha, em letra
 * de maquina, ao lado de nomes como "--gold". Um barbeiro a ver isto pela
 * primeira vez ve sete linhas de codigo e conclui que o programa nao e para
 * ele — foi o que aconteceu numa visita a 25/09/2026.
 *
 * O circulo de cor chega para escolher: abre o seletor do proprio telemovel.
 * O codigo continua la para quem tem a cor da marca escrita num papel, mas
 * so quando o pede.
 */
const CtxCodigos = React.createContext(false)
const TEMA_OMISSAO={
  colors:{bg:'#0A0807',surface:'#141210',elevated:'#1C1915',gold:'#FFFFFF',
          text:'#EDE8DF',textSec:'#8A8272',border:'#221E18'},
  fonts:{heading:'Playfair Display',body:'Inter'},
  radius:12,
  appName:'',
  favicon:'',
  // Preto e branco com o fundo animado ligado: decisao do Diogo a 28/09/2026.
  // E a cara com que uma barbearia nova nasce, e o que o «Repor cores» devolve.
  background:{ativo:true,cor:'#FFFFFF',intensidade:0.5,velocidade:1},
}
// Desligado por omissao. Estava ligado: gravar o site escrevia ativo:true
// no cartao, e uma barbearia que nunca o quis ficava com ele.
const LOYALTY_OMISSAO={ativo:false,stampsNeeded:10,validMonths:6}

// Aceita o formato antigo (em português) e devolve sempre o contrato novo.
function normalizarTema(t){
  const base=structuredClone(TEMA_OMISSAO)
  if(!t||typeof t!=='object')return base
  if(t.colors)return{...base,...t,colors:{...base.colors,...t.colors},fonts:{...base.fonts,...t.fonts},background:{...base.background,...(t.background||{})}}
  // migração do formato anterior desta aba
  const c=t.cores||{},tg=t.tipografia||{},fm=t.forma||{}
  return{...base,
    colors:{...base.colors,
      bg:t.fundo??c.fundo??base.colors.bg,
      surface:t.superficie??c.superficie??base.colors.surface,
      gold:t.primaria??c.primaria??base.colors.gold,
      text:t.texto??c.texto??base.colors.text,
      textSec:t.textoSec??c.textoSec??base.colors.textSec},
    fonts:{heading:tg.titulos??t.fonte??base.fonts.heading,
           body:tg.corpo??t.fonte??base.fonts.body},
    radius:fm.raio??t.raio??base.radius}
}

function LinhaCor({campo,valor,onChange}){
  const mostrarCodigo=React.useContext(CtxCodigos)
  return(
    <div style={{display:'flex',alignItems:'center',gap:13,padding:'11px 0',borderBottom:`1px solid ${BD}`}}>
      <label style={{width:36,height:36,borderRadius:9,flexShrink:0,cursor:'pointer',overflow:'hidden',
        background:valor,border:`1px solid ${BD}`,boxShadow:'inset 0 0 0 1px rgba(0,0,0,.3)'}}>
        <input type="color" value={valor} onChange={e=>onChange(e.target.value)}
          style={{opacity:0,width:'100%',height:'100%',cursor:'pointer'}}/>
      </label>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:15,fontWeight:600,color:T}}>{campo.l}</div>
      </div>
      {mostrarCodigo&&(
        <Inp value={valor} onChange={e=>onChange(e.target.value)}
          style={{width:100,fontFamily:'monospace',fontSize:12.5,textTransform:'uppercase'}}/>
      )}
    </div>
  )
}

/*
 * `claro` e para quando este interruptor aparece em fundo claro — no site da
 * Convecta. Desligado, o fundo era branco a 12% e o botao um castanho
 * escuro: em fundo escuro le-se, em fundo claro desaparecia quase todo, e um
 * interruptor que nao se ve nao e um convite a mexer.
 */
function Interruptor({ligado,onChange,claro=false}){
  return(
    <button onClick={()=>onChange(!ligado)} role="switch" aria-checked={ligado}
      style={{width:40,height:23,borderRadius:12,cursor:'pointer',flexShrink:0,padding:0,
        border:claro&&!ligado?'1px solid rgba(0,0,0,.18)':'none',boxSizing:'border-box',
        background:ligado?Y:(claro?'rgba(0,0,0,.10)':'rgba(255,255,255,.12)'),
        position:'relative',transition:'background .18s'}}>
      <span style={{position:'absolute',top:claro&&!ligado?2:3,left:ligado?20:3,width:17,height:17,
        borderRadius:'50%',transition:'left .18s',
        background:ligado?TY:(claro?'#fff':'#6E6757'),
        boxShadow:claro&&!ligado?'0 1px 3px rgba(0,0,0,.3)':'none'}}/>
    </button>
  )
}

// Editor de comodidades. Existe para resolver um problema real: se a lista
// ficar vazia, a app de cliente inventa "WiFi, estacionamento, cerveja grátis".
// As comodidades que quase todas as barbearias tem. Carregar e mais rapido e
// mais consistente do que escrever — e evita "Wi-fi", "WIFI" e "Wi-Fi" em
// barbearias diferentes.
const COMODIDADES_SUGERIDAS=[
  'Wi-Fi grátis','Estacionamento','Cartão multibanco','MB WAY','Café grátis',
  'Bebida de cortesia','Ar condicionado','Acesso a cadeira de rodas','TV',
  'Sala de espera','Espaço para crianças','Produtos à venda','Marcação online',
  'Perto do metro','Aceita animais',
]

function Comodidades({lista,onChange}){
  const[novo,setNovo]=useState('')
  const[aberto,setAberto]=useState(false)
  const todas=[...COMODIDADES_SUGERIDAS,...lista.filter(c=>!COMODIDADES_SUGERIDAS.includes(c))]
  const add=()=>{
    const v=novo.trim()
    if(!v||lista.includes(v))return setNovo('')
    onChange([...lista,v]);setNovo('')
  }
  /* Fechada mostra so as escolhidas, numa linha. Aberta e uma lista de
     interruptores, como as definicoes do telemovel. Eram dezasseis pilulas
     pretas e brancas misturadas — lia-se mal o que estava ligado. */
  return(
    <div style={{border:`1px solid ${BD}`,borderRadius:12,overflow:'hidden',background:W2}}>
      <button type="button" onClick={()=>setAberto(v=>!v)}
        style={{width:'100%',display:'flex',alignItems:'center',gap:10,padding:'12px 14px',border:0,background:'transparent',
          cursor:'pointer',fontFamily:'inherit',color:T,textAlign:'left'}}>
        <span style={{flex:1,minWidth:0}}>
          <span style={{display:'block',fontSize:15,fontWeight:600}}>{lista.length?`${lista.length} escolhidas`:'Nenhuma escolhida'}</span>
          {!aberto&&lista.length>0&&<span style={{display:'block',fontSize:14,color:T2,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{lista.join(' · ')}</span>}
        </span>
        <span style={{fontSize:14,fontWeight:600,color:T2,flexShrink:0}}>{aberto?'Fechar':'Mudar'}</span>
      </button>
      {aberto&&(
        <div style={{borderTop:`1px solid ${BD}`}}>
          {todas.map(c=>{
            const on=lista.includes(c)
            return(
              <div key={c} style={{display:'flex',alignItems:'center',gap:12,minHeight:46,padding:'0 14px',borderBottom:`1px solid ${BD}`}}>
                <span style={{flex:1,fontSize:15,color:on?T:T2,fontWeight:on?600:400}}>{c}</span>
                <Interruptor ligado={on} onChange={()=>onChange(on?lista.filter(x=>x!==c):[...lista,c])}/>
              </div>
            )
          })}
          <div style={{display:'flex',gap:8,padding:10}}>
            <Inp value={novo} onChange={e=>setNovo(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add()}}}
              placeholder="Outra…" style={{flex:1}}/>
            <Btn v="secondary" onClick={add} disabled={!novo.trim()}>Adicionar</Btn>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Moldura de telemóvel ───────────────────────────────────────────────────
// O conteúdo é desenhado à largura lógica real de um telemóvel (390px) e
// depois reduzido com transform, para as proporções e os tamanhos de letra
// ficarem iguais aos do aparelho e não a uma versão encolhida à mão.
const TLM_L=390, TLM_A=844

/*
 * Largura do telemovel de exemplo quando ele e aberto por cima da pagina,
 * num telemovel de verdade. Ha duas medidas a respeitar e ganha a mais
 * apertada: a largura do ecra e a altura, porque um telemovel inteiro com
 * 844px de altura logica nao cabe num ecra baixo sem se cortar por baixo.
 */
function larguraDaPrevia(){
  if(typeof window==='undefined')return 292
  const porLargura=window.innerWidth-52
  const porAltura=Math.floor((window.innerHeight-136)*TLM_L/TLM_A)
  return Math.max(210,Math.min(300,porLargura,porAltura))
}

function Telemovel({largura=292,children}){
  // O ecra fica DENTRO da moldura (3% de cada lado). A escala tem de ser a
  // do ecra, nao a da moldura inteira — senao o site ficava 6% mais largo
  // do que o ecra e cortava-se do lado direito.
  const moldura=largura*.03
  const e=(largura-2*moldura)/TLM_L
  const agora=new Date().toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'})
  return(
    <div style={{width:largura,height:TLM_A*e+2*moldura,position:'relative',margin:'0 auto'}}>
      <div style={{position:'absolute',inset:0,borderRadius:largura*.155,background:'#101012',
        padding:moldura,boxSizing:'border-box',
        boxShadow:'0 26px 60px rgba(0,0,0,.62), 0 0 0 1px rgba(255,255,255,.09), inset 0 0 0 1px rgba(255,255,255,.05)'}}>
        <div style={{width:'100%',height:'100%',borderRadius:largura*.125,overflow:'hidden',
          position:'relative',background:'#000'}}>
          <div style={{width:TLM_L,height:TLM_A,transform:`scale(${e})`,transformOrigin:'top left',
            overflowY:'auto',overflowX:'hidden',position:'relative'}}>
            {children}
          </div>
          {/* barra de estado e ilha, por cima do conteúdo */}
          <div style={{position:'absolute',top:0,left:0,right:0,height:44*e,pointerEvents:'none',
            display:'flex',alignItems:'center',justifyContent:'space-between',
            padding:`0 ${18*e}px`,color:'#fff',fontSize:12*e,fontWeight:600,
            textShadow:'0 1px 3px rgba(0,0,0,.6)'}}>
            <span>{agora}</span>
            <span style={{display:'flex',alignItems:'center',gap:3*e}}>
              <span style={{fontSize:10*e}}>▮▮▮</span>
              <span style={{width:20*e,height:9.5*e,borderRadius:3*e,border:`${1.3*e}px solid #fff`,
                display:'inline-block',position:'relative'}}>
                <span style={{position:'absolute',inset:1.3*e,background:'#fff',borderRadius:1.5*e,width:'62%'}}/>
              </span>
            </span>
          </div>
          <div style={{position:'absolute',top:10*e,left:'50%',transform:'translateX(-50%)',
            width:104*e,height:30*e,borderRadius:99,background:'#000',pointerEvents:'none'}}/>
          <div style={{position:'absolute',bottom:7*e,left:'50%',transform:'translateX(-50%)',
            width:132*e,height:4.5*e,borderRadius:99,background:'rgba(255,255,255,.45)',pointerEvents:'none'}}/>
        </div>
      </div>
    </div>
  )
}

// ── Pré-visualização real ──────────────────────────────────────────────────
/*
 * O site da barbearia, a sério, dentro da moldura do telemóvel. Antes era um
 * desenho parecido; agora é a própria app de cliente (com ?previa=1), por isso
 * o que o barbeiro vê é exatamente o que o cliente vai ver.
 *
 * O tema e os textos ainda por gravar vão por postMessage e aplicam-se só lá
 * dentro. Quando o barbeiro toca num elemento, a app diz qual foi e aqui
 * abre-se a cor desse elemento.
 */
function PreviaReal({endereco,tema,info,logoUrl,editar,onEditar}){
  const ref=useRef(null)
  const[pronto,setPronto]=useState(false)
  const origem=`https://${endereco}`
  const editarRef=useRef(onEditar)
  editarRef.current=onEditar
  useEffect(()=>{
    const ouvir=ev=>{
      if(ev.origin!==origem)return
      const d=ev.data||{}
      if(d.tipo==='convecta-pronto')setPronto(p=>p?p+1:1)
      if(d.tipo==='convecta-editar'&&typeof d.chave==='string')editarRef.current?.(d)
    }
    window.addEventListener('message',ouvir)
    return()=>window.removeEventListener('message',ouvir)
  },[origem])
  useEffect(()=>{
    if(!pronto)return
    ref.current?.contentWindow?.postMessage({tipo:'convecta-tema',tema,info,logoUrl},origem)
  },[tema,info,logoUrl,pronto,origem])
  useEffect(()=>{
    if(!pronto)return
    ref.current?.contentWindow?.postMessage({tipo:'convecta-modo',editar},origem)
  },[editar,pronto,origem])
  // Subiu ou apagou-se uma foto (PainelGaleria): a previa vai buscar a
  // galeria de novo, em vez de so a mostrar depois de recarregar.
  useEffect(()=>{
    const f=()=>ref.current?.contentWindow?.postMessage({tipo:'convecta-galeria'},origem)
    window.addEventListener('convecta-galeria',f)
    return()=>window.removeEventListener('convecta-galeria',f)
  },[origem])
  return(
    <div style={{position:'relative',width:TLM_L,height:TLM_A,background:tema?.colors?.bg||'#000'}}>
      <iframe ref={ref} src={`${origem}/?previa=1`} title="O teu site, como o cliente o vê"
        style={{width:TLM_L,height:TLM_A,border:0,display:'block'}}/>
      {!pronto&&(
        <div style={{position:'absolute',inset:0,display:'grid',placeItems:'center',color:'#bbb',fontSize:15}}>
          A abrir o teu site…
        </div>
      )}
    </div>
  )
}

// O que se pode mudar ao tocar na pré-visualização. `k` vive em
// tema.elementos (só aquele elemento); `cor` é uma das cores base.
const ALVOS_EDICAO={
  botao:   {l:'Botão principal',     campos:[{k:'botao',l:'Fundo do botão',base:'gold'},{k:'botaoTexto',l:'Texto do botão',base:'#0A0804'}]},
  preco:   {l:'Preços',              campos:[{k:'preco',l:'Cor dos preços',base:'gold'}]},
  titulo:  {l:'Títulos',             campos:[{k:'titulo',l:'Cor dos títulos',base:'text'}]},
  menu:    {l:'Menu de baixo',       campos:[{k:'menu',l:'Fundo do menu',base:'#121212'},{k:'menuAtivo',l:'Página em que estás',base:'gold'}]},
  cartao:  {l:'Cartões',             campos:[{k:'cartao',l:'Fundo dos cartões',base:'surface'}]},
  estrelas:{l:'Estrelas',            campos:[{k:'estrelas',l:'Cor das estrelas',base:'gold'}]},
  link:    {l:'Links',               campos:[{k:'link',l:'Cor dos links',base:'gold'}]},
  etiqueta:{l:'Etiqueta sobre o nome',campos:[{k:'etiqueta',l:'Cor da etiqueta',base:'gold'}]},
  texto:   {l:'Texto',               campos:[{cor:'text',l:'Texto principal'},{cor:'textSec',l:'Texto secundário'}]},
  fundo:   {l:'Fundo da página',     campos:[{cor:'bg',l:'Fundo'},{cor:'surface',l:'Caixas'},{cor:'border',l:'Contornos'}]},
}

// Contraste entre duas cores (WCAG). Abaixo de 3 lê-se mal.
function contraste(a,b){
  const lum=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return null
    const n=parseInt(m[1],16),c=[n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})
    return .2126*c[0]+.7152*c[1]+.0722*c[2]}
  const x=lum(a),y=lum(b);if(x==null||y==null)return 21
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}

/*
 * Editar UMA peça do site: a que o barbeiro tocou. Texto/ícone, fundo e
 * contorno (este só se a peça tiver contorno). Guarda-se em tema.pecas pela
 * chave que a app de cliente mandou (página + lugar da peça).
 */
// A lista de cores que aparece ao carregar em «Editar». Primeiro as cores do
// próprio site (para ficar tudo a condizer), depois uma paleta pronta.
const PALETA=['#FFFFFF','#EDE8DF','#BDBDBD','#6B6B6B','#2A2622','#000000',
  '#C9A227','#F5C542','#E67E22','#E74C3C','#C2185B','#8E44AD','#2980B9','#1ABC9C','#27AE60','#795548']

function Amostras({cores,valor,onEscolher}){
  return(
    <div style={{display:'flex',flexWrap:'wrap',gap:8,padding:'4px 0 10px'}}>
      {cores.map(c=>{
        const igual=(valor||'').toLowerCase()===c.toLowerCase()
        return(
          <button key={c} type="button" onClick={()=>onEscolher(c)} aria-label={`Cor ${c}`} title={c}
            style={{width:32,height:32,borderRadius:'50%',background:c,cursor:'pointer',padding:0,flexShrink:0,
              border:igual?`3px solid ${Y}`:'1px solid rgba(255,255,255,.25)',
              boxShadow:igual?'0 0 0 2px #000 inset':'inset 0 0 0 1px rgba(0,0,0,.25)'}}/>
        )
      })}
    </div>
  )
}

/*
 * Editar UMA peça do site: a que o barbeiro tocou e depois carregou em
 * «Editar». Aparece por cima do telemóvel, com uma lista de cores para tocar.
 * Guarda-se em tema.pecas pela chave que a app de cliente mandou.
 */
function EditorDePeca({peca,tema,onMudar,onRepor,onFechar,onNome,nomeDeSistema}){
  const atual=tema.pecas?.[peca.chave]||{}
  // O nome da barbearia nao e cor nenhuma: escreve-se. A pagina do cliente
  // marca-o com data-peca="nome" e a pre-visualizacao manda o recado em
  // `papel`, para tocar no titulo abrir a caixa de escrever.
  const eONome=peca.papel==='nome'
  const oculto=atual.oculto===true
  const forma=peca.forma||'caixa'
  const campos=[
    {k:'cor',l:forma==='icone'?'Cor do ícone':'Cor do texto',show:forma!=='caixa'||!!peca.cor},
    {k:'fundo',l:'Fundo',show:true},
    {k:'borda',l:'Contorno',show:!!peca.borda||!!atual.borda},
  ].filter(c=>c.show)
  const[campo,setCampo]=useState(campos[0].k)
  useEffect(()=>{setCampo(campos[0].k)// eslint-disable-next-line
  },[peca.chave])
  const valor=k=>atual[k]||peca[k]||(k==='fundo'?(tema.colors.surface||'#141210'):'#FFFFFF')
  const doSite=[tema.colors.gold,tema.colors.text,tema.colors.textSec,tema.colors.bg,tema.colors.surface].filter(Boolean)
  const cores=[...new Set([...doSite,...PALETA].map(c=>c.toUpperCase()))]
  const fraco=forma!=='caixa'&&contraste(valor('cor'),atual.fundo||peca.fundo||tema.colors.bg)<3
  return(
    <div style={{background:'#16130F',border:`1px solid ${Y}66`,borderRadius:16,padding:'12px 14px',
      boxShadow:'0 -8px 40px rgba(0,0,0,.6)',maxHeight:'100%',overflowY:'auto'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
        <div style={{minWidth:0}}>
          <div style={{fontSize:10.5,color:T3,fontWeight:700,letterSpacing:'.6px'}}>
            {peca.global?'EM TODAS AS PÁGINAS':'SÓ ESTA PEÇA'}
          </div>
          <div style={{fontSize:14.5,fontWeight:700,color:T,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{peca.nome}</div>
        </div>
        <button onClick={onFechar} style={{background:Y,border:'none',color:'#111',fontWeight:700,fontSize:13,
          cursor:'pointer',padding:'7px 14px',borderRadius:99,fontFamily:'inherit',flexShrink:0}}>Feito</button>
      </div>
      {campos.length>1&&(
        <div style={{display:'flex',gap:6,margin:'12px 0 8px'}}>
          {campos.map(c=>(
            <button key={c.k} onClick={()=>setCampo(c.k)}
              style={{flex:1,padding:'8px 6px',borderRadius:9,cursor:'pointer',fontFamily:'inherit',fontSize:12.5,fontWeight:700,
                border:`1px solid ${campo===c.k?Y:BD}`,background:campo===c.k?`${Y}22`:'transparent',color:campo===c.k?YT:T2,
                display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>
              <span style={{width:12,height:12,borderRadius:'50%',background:valor(c.k),border:'1px solid rgba(255,255,255,.3)'}}/>
              {c.l}
            </button>
          ))}
        </div>
      )}
      {eONome&&(
        <div style={{margin:'12px 0 4px'}}>
          <div style={{fontSize:12.5,color:T2,marginBottom:6,fontWeight:600}}>Nome {nicho().da}</div>
          <Inp value={tema.appName||''} onChange={e=>onNome?.(e.target.value)}
            placeholder={nomeDeSistema||`Nome ${nicho().da}`}/>
          <div style={{fontSize:11.5,color:T3,marginTop:6,lineHeight:1.5}}>
            E o nome que o cliente ve no site e no telemovel. Em branco, fica
            «{nomeDeSistema||'o nome do registo'}».
          </div>
        </div>
      )}
      {campos.length===1&&<div style={{fontSize:12.5,color:T2,margin:'10px 0 6px',fontWeight:600}}>{campos[0].l}</div>}
      <Amostras cores={cores} valor={valor(campo)} onEscolher={v=>onMudar(peca.chave,campo,v)}/>
      <LinhaCor campo={{l:'Outra cor',d:'toca no círculo para escolher qualquer cor'}}
        valor={valor(campo)} onChange={v=>onMudar(peca.chave,campo,v)}/>
      {fraco&&<div style={{fontSize:12,color:O,marginTop:8}}>Com estas cores o texto lê-se mal.</div>}

      {/* Tirar a peça do site. Fica meio transparente aqui, para se poder
          voltar a mostrar; no site do cliente desaparece. */}
      <button onClick={()=>onMudar(peca.chave,'oculto',!oculto)}
        style={{marginTop:12,width:'100%',padding:'10px 12px',borderRadius:10,cursor:'pointer',fontFamily:'inherit',
          fontSize:13.5,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',gap:8,
          border:`1px solid ${oculto?G:'#E74C3C88'}`,background:oculto?`${G}1A`:'rgba(231,76,60,.10)',color:oculto?G:'#F08A7E'}}>
        {oculto?'👁  Voltar a mostrar no site':'🗑  Remover do site'}
      </button>
      {oculto
        ?<div style={{fontSize:11.5,color:T3,marginTop:6,lineHeight:1.5}}>Os clientes já não veem esta peça. Aqui aparece meio transparente para a poderes voltar a mostrar.</div>
        :peca.forma!=='caixa'&&/marcar|continuar|confirmar/i.test(peca.nome||'')&&
          <div style={{fontSize:11.5,color:O,marginTop:6,lineHeight:1.5}}>Atenção: sem este botão os clientes podem não conseguir marcar.</div>}

      {Object.keys(atual).length>0&&(
        <button onClick={()=>onRepor(peca.chave)}
          style={{marginTop:10,background:'none',border:'none',color:T2,fontSize:12.5,cursor:'pointer',
            textDecoration:'underline',padding:0,fontFamily:'inherit'}}>
          Voltar ao que estava
        </button>
      )}
    </div>
  )
}

function EditorDeElemento({alvo,tema,onElemento,onCor,onRepor,onFechar}){
  // No telemovel o editor aparece por cima da moldura: traz-se para o ecra.
  const caixa=useRef(null)
  useEffect(()=>{caixa.current?.scrollIntoView?.({block:'nearest',behavior:'smooth'})},[alvo])
  const def=ALVOS_EDICAO[alvo];if(!def)return null
  const valorDe=c=>{
    if(c.cor)return tema.colors[c.cor]
    const v=tema.elementos?.[c.k];if(v)return v
    return c.base.startsWith('#')?c.base:tema.colors[c.base]
  }
  const mudou=def.campos.some(c=>c.k&&tema.elementos?.[c.k])
  const aviso=alvo==='botao'&&contraste(valorDe(def.campos[0]),valorDe(def.campos[1]))<3
  return(
    <div ref={caixa} style={{background:W2,border:`1px solid ${Y}55`,borderRadius:14,padding:'12px 14px',marginBottom:12,
      boxShadow:'0 10px 30px rgba(0,0,0,.4)'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
        <div>
          <div style={{fontSize:10.5,color:T3,fontWeight:700,letterSpacing:'.6px'}}>A MUDAR</div>
          <div style={{fontSize:14.5,fontWeight:700,color:T}}>{def.l}</div>
        </div>
        <button onClick={onFechar} aria-label="Fechar"
          style={{background:'none',border:'none',color:T2,fontSize:18,cursor:'pointer',padding:4}}>✕</button>
      </div>
      {def.campos.map(c=>(
        <LinhaCor key={c.k||c.cor} campo={{l:c.l,d:c.k?'só este elemento':'cor base do site'}}
          valor={valorDe(c)} onChange={v=>c.k?onElemento(c.k,v):onCor(c.cor,v)}/>
      ))}
      {aviso&&<div style={{fontSize:12,color:O,marginTop:8}}>O texto do botão lê-se mal com esta cor de fundo.</div>}
      {mudou&&(
        <button onClick={()=>onRepor(def.campos.filter(c=>c.k).map(c=>c.k))}
          style={{marginTop:10,background:'none',border:'none',color:T2,fontSize:12.5,cursor:'pointer',
            textDecoration:'underline',padding:0,fontFamily:'inherit'}}>
          Voltar à cor base
        </button>
      )}
    </div>
  )
}

// ── Pré-visualização (desenho antigo, já não usado) ────────────────────────
function Previsualizacao({tema,info,biz,endereco}){
  const c=tema.colors,r=tema.radius
  const nome=tema.appName||biz.name||nicho().Casa
  return(
    <div style={{minHeight:'100%',background:c.bg,
      fontFamily:`'${tema.fonts.body}', system-ui, sans-serif`}}>

      <div style={{position:'relative',height:230,display:'flex',alignItems:'flex-end',padding:'16px 18px 18px',
        background:info.coverImageUrl
          ?`linear-gradient(to top, ${c.bg}F2, ${c.bg}44), url(${info.coverImageUrl}) center/cover`
          :`linear-gradient(150deg, ${c.gold}3A, ${c.surface})`}}>
        <div style={{display:'flex',alignItems:'center',gap:11}}>
          {biz.logo_url
            ?<img src={biz.logo_url} alt="" style={{height:42,width:'auto',maxWidth:130,objectFit:'contain',borderRadius:8,display:'block'}}/>
            :<div style={{width:38,height:38,borderRadius:9,background:c.gold,display:'grid',
                placeItems:'center',color:c.bg,fontWeight:800,fontSize:16}}>{nome[0].toUpperCase()}</div>}
          <div>
            <div style={{fontSize:19,fontWeight:700,color:c.text,lineHeight:1.15,
              fontFamily:`'${tema.fonts.heading}', serif`}}>{nome}</div>
            <div style={{fontSize:11.5,color:c.textSec,marginTop:2}}>
              {info.tagline||'Marcações online'}
            </div>
          </div>
        </div>
      </div>

      <div style={{padding:16}}>
        {info.description&&(
          <div style={{fontSize:12,color:c.textSec,lineHeight:1.6,marginBottom:16}}>{info.description}</div>
        )}

        <div style={{fontSize:10.5,color:c.textSec,fontWeight:700,letterSpacing:'.6px',marginBottom:9}}>SERVIÇOS</div>
        {(nicho().id==='barbearia'?[{n:'Corte de Cabelo',d:'30 min',p:'15,00 €'},{n:'Corte + Barba',d:'45 min',p:'22,00 €'}]:[{n:'Serviço',d:'45 min',p:'25,00 €'},{n:'Tratamento completo',d:'60 min',p:'40,00 €'}]).map(s=>(
          <div key={s.n} style={{background:c.surface,borderRadius:r,padding:'12px 14px',marginBottom:9,
            border:`1px solid ${c.border}`,display:'flex',alignItems:'center',gap:10}}>
            <div style={{flex:1}}>
              <div style={{fontSize:13,fontWeight:600,color:c.text}}>{s.n}</div>
              <div style={{fontSize:11,color:c.textSec,marginTop:2}}>{s.d}</div>
            </div>
            <div style={{fontSize:13,fontWeight:700,color:c.gold}}>{s.p}</div>
          </div>
        ))}

        {info.amenities.length>0&&(
          <div style={{marginTop:16}}>
            <div style={{fontSize:10.5,color:c.textSec,fontWeight:700,letterSpacing:'.6px',marginBottom:9}}>COMODIDADES</div>
            <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
              {info.amenities.map(a=>(
                <span key={a} style={{fontSize:11,color:c.textSec,background:c.elevated,
                  border:`1px solid ${c.border}`,borderRadius:r*.6,padding:'4px 9px'}}>{a}</span>
              ))}
            </div>
          </div>
        )}

        <div style={{marginTop:16,background:c.elevated,borderRadius:r,padding:'13px 15px',
          border:`1px solid ${c.border}`}}>
          <div style={{fontSize:11.5,color:c.text,fontWeight:600,marginBottom:8}}>
            Cartão de fidelidade
          </div>
          <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
            {Array.from({length:Math.min(info.loyalty.stampsNeeded,12)},(_,i)=>(
              <span key={i} style={{width:15,height:15,borderRadius:'50%',
                border:`1.5px solid ${i<3?c.gold:c.border}`,background:i<3?c.gold:'transparent'}}/>
            ))}
          </div>
          <div style={{fontSize:10.5,color:c.textSec,marginTop:7}}>
            3 de {info.loyalty.stampsNeeded} · válido {info.loyalty.validMonths} meses
          </div>
        </div>

        <button style={{width:'100%',marginTop:16,padding:13,borderRadius:r,border:'none',
          background:c.gold,color:c.bg,fontSize:14,fontWeight:700,cursor:'default',
          fontFamily:'inherit'}}>Marcar agora</button>
        <div style={{textAlign:'center',fontSize:10.5,color:c.textSec,marginTop:11}}>{endereco}</div>
      </div>
    </div>
  )
}

// ── Aba Design ─────────────────────────────────────────────────────────────
const PAINEIS=[{id:'marca',l:'Logótipo'},{id:'cabecalho',l:'Tema'},{id:'sugestao',l:'Sugestão'},{id:'cores',l:'Cores'},{id:'fundo',l:'Fundo'},
               {id:'tipo',l:'Letra'},{id:'info',l:'Conteúdo'},{id:'galeria',l:'Fotos'}]

/*
 * O guia da primeira vez.
 *
 * Era um cartao com tres ecras de texto: lia-se e fechava-se, e nao ficava
 * nada. Passa a ser o mesmo guia que a demonstracao usa (TourDemo): escurece
 * a pagina, poe um rectangulo a volta da coisa de que esta a falar, e diz uma
 * frase. Aponta em vez de descrever.
 *
 * As marcas (data-tour) estao nos proprios elementos desta pagina.
 */
const CHAVE_TUTORIAL='convecta:meusite:guia'

const PASSOS_GUIA=[
  {alvo:'site-previa',titulo:'Este é o site dos teus clientes',
   texto:'É aqui que eles escolhem o serviço e marcam a hora. Já está a funcionar — isto é o site a sério, em pequeno.'},
  {alvo:'site-previa',titulo:'Para mudar, toca na própria imagem',
   texto:'Toca num título, num preço ou num botão aqui dentro. Abre a cor dessa peça e mudas ali mesmo, a ver o resultado.'},
  {alvo:'site-logotipo',titulo:'O caminho curto: o teu logótipo',
   texto:'Se não te apetece escolher nada, larga aqui o teu logótipo. Nós lemos as cores dele e montamos o desenho todo por ti.'},
  {alvo:'site-separadores',titulo:'O resto está aqui',
   texto:'Logótipo, cores, fundo, letra, textos e fotos. Um separador de cada vez, e nenhum é obrigatório.'},
  {alvo:'site-guardar',titulo:'No fim, Guardar design',
   texto:'Enquanto não carregares aqui, os teus clientes continuam a ver o site como está agora. Podes mexer à vontade.'},
]
// Pre-visualizacao do fundo animado. Repete o desenho do convecta-client em
// pequeno, para se escolher a cor a olhar para o efeito e nao para um quadrado.
// Se mexeres no desenho la, mexe aqui — sao dois sitios, nao ha volta a dar
// sem partilhar codigo entre dois repositorios.
function PreviaFundo({cor,fundo,intensidade,velocidade}){
  const ref=useRef(null)
  useEffect(()=>{
    const cv=ref.current; if(!cv) return
    const ctx=cv.getContext('2d'); if(!ctx) return
    const h=String(cor||'').replace('#',''); const full=h.length===3?h.split('').map(c=>c+c).join(''):h
    const n=/^[0-9a-f]{6}$/i.test(full)?parseInt(full,16):0xFFFFFF
    const r=(n>>16)&255,g=(n>>8)&255,b=n&255
    let raf=0
    const dpr=Math.min(window.devicePixelRatio||1,2)
    const W=cv.clientWidth,H=cv.clientHeight
    cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    const desenhar=(ms)=>{
      const t=ms/1000*velocidade
      ctx.globalCompositeOperation='source-over'
      ctx.fillStyle=fundo||'#0A0807'; ctx.fillRect(0,0,W,H)
      ctx.globalCompositeOperation='lighter'; ctx.lineCap='round'
      // A MESMA conta do FundoOndas.jsx da app de cliente. Se mexeres numa,
      // mexe na outra — senao a pre-visualizacao mente.
      const espaco=H/10
      const onda=Math.min(W*0.075,espaco*0.5)
      for(let i=0;i<9;i++){
        const base=espaco*(i+1)
        const a1=onda*(0.65+0.35*Math.sin(i*2.1)),a2=onda*0.3
        const f1=(1.1+0.35*Math.sin(i*1.7))/W*Math.PI*2, f2=2.7/W*Math.PI*2
        ctx.beginPath()
        for(let x=-14;x<=W+14;x+=8){
          const y=base+a1*Math.sin(x*f1+t*(0.16+i*0.017)*Math.PI*2+i*1.3)
                     +a2*Math.sin(x*f2-t*(0.09+i*0.011)*Math.PI*2+i*0.7)
          if(x<=0)ctx.moveTo(x,y); else ctx.lineTo(x,y)
        }
        const c=((t*(0.055+i*0.006)+i*0.11)%1.4)-0.2
        const gd=ctx.createLinearGradient(0,0,W,0)
        const cl=(al)=>`rgba(${r},${g},${b},${al})`
        const p=(x)=>Math.min(1,Math.max(0,x))
        const fr=0.22*intensidade, ft=0.95*intensidade
        gd.addColorStop(0,cl(fr)); gd.addColorStop(p(c-0.3),cl(fr))
        gd.addColorStop(p(c),cl(ft))
        gd.addColorStop(p(c+0.3),cl(fr)); gd.addColorStop(1,cl(fr))
        ctx.strokeStyle=gd
        ctx.globalAlpha=0.16; ctx.lineWidth=14; ctx.stroke()
        ctx.globalAlpha=1; ctx.lineWidth=1; ctx.stroke()
      }
      raf=requestAnimationFrame(desenhar)
    }
    raf=requestAnimationFrame(desenhar)
    return()=>cancelAnimationFrame(raf)
  },[cor,fundo,intensidade,velocidade])
  return(
    <div style={{marginTop:16}}>
      <Lbl>Pré-visualização</Lbl>
      {/* Em forma de telemovel, nao em faixa larga: e num telemovel que
          quase toda a gente ve este fundo, e numa faixa baixa as ondas
          apareciam esmagadas — o barbeiro aprovava uma coisa e recebia
          outra. */}
      <div style={{display:'flex',justifyContent:'center'}}>
        <canvas ref={ref} style={{width:184,height:380,borderRadius:16,
          border:`1px solid ${BD}`,display:'block'}}/>
      </div>
    </div>
  )
}

// Na demonstração (site da Convecta) nada vai para o servidor: as imagens
// ficam no próprio browser, como data URL, e só vivem na pré-visualização.

/*
 * OS TEMAS DO TOPO DO SITE.
 *
 * Cada miniatura e um desenho do topo, a cinzento, como a concorrencia
 * mostra os dela: ve-se a forma, nao as cores. As cores sao as do site e
 * mudam-se nas Cores. O site do cliente desenha-os em Cabecalho.jsx; os ids
 * tem de ser os mesmos dos dois lados.
 */
const TEMAS_TOPO=[
  {id:'classico',l:'Clássico'},{id:'simples',l:'Simples'},{id:'capa',l:'Capa'},{id:'letreiro',l:'Letreiro'},
  {id:'carrossel',l:'Três fotos'},{id:'capa-logo',l:'Capa e logo'},{id:'moldura',l:'Moldura'},{id:'rasgado',l:'Rasgado'},
  {id:'janelas',l:'Janelas'},{id:'selos',l:'Selos'},{id:'ecra',l:'Ecrã inteiro'},{id:'passadeira',l:'Passadeira'},
  {id:'cartao',l:'Cartão'},{id:'ondas',l:'Ondas'},{id:'editorial',l:'Editorial'},{id:'pincel',l:'Pincel'},
]

function MiniTopo({id}){
  const N=<b className="mt-n">Nome</b>, F=<i className="mt-f"/>, L=<u className="mt-l"/>
  const d={
    classico:<div className="mt mt-escuro mt-baixo"><i className="mt-f" style={{width:'50%',margin:0}}/><b className="mt-n" style={{alignSelf:'flex-start'}}>Nome</b><i className="mt-btn"/></div>,
    simples:<div className="mt">{L}{N}{F}</div>,
    capa:<div className="mt mt-sem"><s className="mt-capa esbate"/>{N}{F}</div>,
    letreiro:<div className="mt mt-sem"><div className="mt-letreiro">{Array(7).fill(0).map((_,i)=><span key={i}>Nome Nome Nome</span>)}</div><u className="mt-l grande"/></div>,
    carrossel:<div className="mt">{N}<div className="mt-tres"><s/><s className="meio"/><s/></div>{F}</div>,
    'capa-logo':<div className="mt mt-sem"><s className="mt-capa"/><u className="mt-l grande sobe"/>{N}{F}</div>,
    moldura:<div className="mt"><div className="mt-moldura"><s/><b className="mt-n claro">Nome</b></div></div>,
    rasgado:<div className="mt mt-sem"><div className="mt-rasgado"><u className="mt-l"/><b className="mt-n claro">Nome</b></div></div>,
    janelas:<div className="mt">{N}<div className="mt-janelas"><s className="a"/><s className="b"/><s className="c"/></div></div>,
    selos:<div className="mt"><div className="mt-selos"><s className="g"/><s className="p"/></div>{N}{F}</div>,
    ecra:<div className="mt mt-cinza">{L}<b className="mt-n claro">Nome</b><i className="mt-f claro"/><em className="mt-seta"/></div>,
    passadeira:<div className="mt mt-cinza mt-baixo"><div className="mt-passa">Nome ✱ Nome ✱ Nome</div>{L}<i className="mt-f claro"/><em className="mt-seta"/></div>,
    cartao:<div className="mt">{F}<div className="mt-cartao"><u className="mt-l"/><b className="mt-n claro">Nome</b></div></div>,
    ondas:<div className="mt mt-sem"><s className="mt-capa onda"/>{N}{F}</div>,
    editorial:<div className="mt mt-cinza mt-baixo"><div className="mt-edit"><b className="mt-n claro">Nome</b><i className="mt-f claro"/></div></div>,
    pincel:<div className="mt mt-sem"><div className="mt-pincel"><u className="mt-l"/><b className="mt-n claro">Nome</b></div></div>,
  }
  return d[id]||null
}

function EscolherCabecalho({valor,onEscolher}){
  return(
    <div className="mt-grelha">
      <style dangerouslySetInnerHTML={{__html:CSS_MT}}/>
      {TEMAS_TOPO.map(t=>(
        <button key={t.id} type="button" className={`mt-opcao${valor===t.id?' on':''}`} onClick={()=>onEscolher(t.id)}>
          <MiniTopo id={t.id}/>
          <span>{t.l}</span>
        </button>
      ))}
    </div>
  )
}

const CSS_MT=`
.mt-grelha { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 12px; }
.mt-opcao { display: flex; flex-direction: column; gap: 7px; align-items: stretch; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; color: var(--text-sec, #888); font-size: 13px; font-weight: 600; text-align: center; }
.mt-opcao.on { color: var(--text, #111); }
.mt-opcao.on .mt { outline: 2px solid var(--text, #111); outline-offset: 2px; }
.mt { position: relative; aspect-ratio: 9 / 15; border-radius: 12px; background: #fff; border: 1px solid #e6e6e6; overflow: hidden;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; padding: 8px; color: #111; }
.mt-sem { justify-content: flex-start; padding: 0 0 8px; }
.mt-escuro { background: #2b2b2b; }
.mt-escuro .mt-n { color: #fff; }
.mt-cinza { background: linear-gradient(#9c9c9c, #6e6e6e); }
.mt-baixo { justify-content: flex-end; }
.mt-n { font-size: 10px; font-weight: 800; color: #111; line-height: 1; }
.mt-n.claro { color: #fff; }
.mt-f { display: block; width: 70%; height: 3px; border-radius: 2px; background: #bbb; margin-top: 1px; }
.mt-f.claro { background: rgba(255,255,255,.75); }
.mt-btn { display: block; width: 100%; height: 7px; border-radius: 3px; background: #fff; margin-top: 2px; }
.mt-l { display: block; width: 18px; height: 18px; border-radius: 5px; background: #ddd; flex-shrink: 0; }
.mt-l.grande { width: 30px; height: 30px; border-radius: 8px; }
.mt-l.sobe { margin-top: -18px; border: 2px solid #fff; }
.mt-seta { display: block; width: 10px; height: 10px; border-radius: 999px; background: rgba(255,255,255,.5); }
.mt s { display: block; text-decoration: none; background: #d9d9d9; }
.mt-capa { width: 100%; height: 48%; flex-shrink: 0; }
.mt-capa.esbate { -webkit-mask-image: linear-gradient(#000 40%, transparent); mask-image: linear-gradient(#000 40%, transparent); margin-bottom: -10px; }
.mt-capa.onda { -webkit-mask-image: radial-gradient(10px 7px at 10px 100%, transparent 98%, #000) 0 0 / 20px 100% repeat-x; mask-image: radial-gradient(10px 7px at 10px 100%, transparent 98%, #000); mask-size: 20px 100%; }
.mt-letreiro { position: absolute; inset: -6px; display: flex; flex-direction: column; justify-content: center; transform: rotate(-8deg); }
.mt-letreiro span { white-space: nowrap; font-size: 13px; font-weight: 800; color: #111; opacity: .8; line-height: 1.05; }
.mt-letreiro + .mt-l { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); background: #ccc; }
.mt-tres { display: grid; grid-template-columns: 1fr 1.3fr 1fr; gap: 3px; width: 100%; align-items: center; }
.mt-tres s { height: 30px; border-radius: 4px; }
.mt-tres s.meio { height: 38px; }
.mt-moldura { width: 88%; background: #111; padding: 5px 5px 7px; border-radius: 2px; display: flex; flex-direction: column; align-items: center; gap: 5px; }
.mt-moldura s { width: 100%; height: 70px; }
.mt-rasgado { width: 100%; height: 58%; background: #111; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px;
  clip-path: polygon(0 0, 100% 0, 100% 92%, 90% 100%, 80% 93%, 70% 99%, 60% 92%, 50% 100%, 40% 93%, 30% 99%, 20% 92%, 10% 100%, 0 93%); }
.mt-janelas { position: relative; width: 100%; height: 70px; }
.mt-janelas s { position: absolute; border: 2px solid #222; border-top-width: 5px; background: #e2e2e2; border-radius: 3px; }
.mt-janelas .a { left: 0; top: 10px; width: 55%; height: 52px; transform: rotate(-8deg); }
.mt-janelas .b { right: 0; top: 12px; width: 55%; height: 52px; transform: rotate(8deg); }
.mt-janelas .c { left: 20%; top: 0; width: 60%; height: 66px; z-index: 2; }
.mt-selos { position: relative; width: 100%; height: 70px; }
.mt-selos s { position: absolute; background: #e4e4e4; outline: 3px dotted #fff; outline-offset: -2px; box-shadow: 0 4px 10px rgba(0,0,0,.15); border: 3px solid #fff; }
.mt-selos .g { left: 6%; top: 0; width: 62%; height: 60px; transform: rotate(-3deg); }
.mt-selos .p { right: 4%; bottom: 0; width: 40%; height: 38px; transform: rotate(5deg); background: #cfcfcf; }
.mt-passa { position: absolute; top: 8px; left: -4px; white-space: nowrap; font-size: 12px; font-weight: 800; color: #fff; }
.mt-cartao { width: 92%; height: 58%; border-radius: 8px; background: linear-gradient(#a5a5a5, #7a7a7a); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; }
.mt-edit { width: 100%; display: flex; justify-content: space-between; align-items: flex-end; gap: 6px; }
.mt-edit .mt-f { width: 40%; }
.mt-pincel { width: 100%; height: 60%; background: linear-gradient(#9c9c9c, #6e6e6e); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px;
  -webkit-mask-image: radial-gradient(9px 5px at 9px 100%, transparent 98%, #000); -webkit-mask-size: 18px 100%; mask-image: radial-gradient(9px 5px at 9px 100%, transparent 98%, #000); mask-size: 18px 100%; }
`


/*
 * Os sete fundos em gradiente. Os mesmos ids e cores de base do site do
 * cliente (src/lib/fundosGradiente.js); aqui juntam-se as cores do site que
 * combinam com cada um, aplicadas ao escolher.
 */
const GRADIENTES={
  noite:{l:'Noite',base:'#060607',manchas:['#2E2E36','#141417','#3C3C46'],
    cores:{bg:'#09090B',surface:'#141417',elevated:'#1C1C20',text:'#F4F4F5',textSec:'#A1A1AA',border:'#27272A',gold:'#FFFFFF'}},
  prata:{l:'Prata',base:'#E4E4E8',manchas:['#FFFFFF','#C9C9D1','#F2F2F5'],
    cores:{bg:'#E4E4E8',surface:'#F4F4F6',elevated:'#FFFFFF',text:'#141416',textSec:'#5E5E66',border:'#D2D2D8',gold:'#141416'}},
  ceu:{l:'Céu',base:'#B9D6F2',manchas:['#EAF4FF','#7FB6EC','#A9CFF4'],
    cores:{bg:'#C6DEF5',surface:'#E6F1FC',elevated:'#FFFFFF',text:'#0B1B2E',textSec:'#45607C',border:'#AECAE6',gold:'#0B1B2E'}},
  vinho:{l:'Vinho',base:'#4A060B',manchas:['#A3242B','#6E0A12','#2A0306'],
    cores:{bg:'#43070B',surface:'#5A0D13',elevated:'#6B141B',text:'#FFF1F1',textSec:'#E0B2B5',border:'#7A2228',gold:'#FFFFFF'}},
  brasa:{l:'Brasa',base:'#17110F',manchas:['#C24A1C','#3A2721','#0C0807'],
    cores:{bg:'#17110F',surface:'#221A17',elevated:'#2C221E',text:'#F6EDE7',textSec:'#B8A69B',border:'#3A2E29',gold:'#E0612A'}},
  ametista:{l:'Ametista',base:'#2C0C58',manchas:['#8F2BE8','#B04FD6','#4A1490'],
    cores:{bg:'#2A0B54',surface:'#36116A',elevated:'#43187F',text:'#F7F0FF',textSec:'#CDB6EE',border:'#55259A',gold:'#E9CCFF'}},
  rosa:{l:'Rosa',base:'#F3C3DD',manchas:['#FFE6F2','#E8559F','#F7A9D0'],
    cores:{bg:'#F6CFE3',surface:'#FBE7F1',elevated:'#FFFFFF',text:'#3A0520',textSec:'#8A4A68',border:'#EBB0CD',gold:'#DC0E84'}},
  aurora:{l:'Aurora',base:'#15212A',manchas:['#1F9A66','#2A4A55','#0B151B'],
    cores:{bg:'#15212A',surface:'#1D2C33',elevated:'#26383F',text:'#EAF6F1',textSec:'#9DB5AE',border:'#2F444A',gold:'#3BD18A'}},
}
const CSS_FG=`
.fg-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: var(--elevated, #f2f2f2); margin: 12px 0; }
.fg-seg button { min-height: 40px; border: 0; border-radius: 9px; background: transparent; font: inherit; font-size: 14.5px; font-weight: 600; color: var(--text-sec, #666); cursor: pointer; }
.fg-seg button.on { background: var(--text, #111); color: var(--surface, #fff); }
.fg-grelha { display: flex; gap: 10px; overflow-x: auto; padding: 4px 2px 12px; scrollbar-width: none; }
.fg-grelha::-webkit-scrollbar { display: none; }
.fg-opcao { flex: 0 0 104px; display: flex; flex-direction: column; gap: 6px; border: 0; background: none; padding: 0; cursor: pointer; font: inherit; font-size: 13px; font-weight: 600; color: var(--text-sec, #666); }
.fg-opcao.on { color: var(--text, #111); }
.fg-amostra { position: relative; display: block; height: 70px; border-radius: 12px; overflow: hidden; }
.fg-opcao.on .fg-amostra { outline: 2px solid var(--text, #111); outline-offset: 2px; }
.fg-amostra i { position: absolute; width: 90px; height: 90px; border-radius: 50%; filter: blur(16px); }
.fg-amostra i:nth-child(1) { left: -30px; top: -40px; animation: fg-m1 6s ease-in-out infinite alternate; }
.fg-amostra i:nth-child(2) { right: -34px; top: 0; animation: fg-m2 7s ease-in-out infinite alternate; }
.fg-amostra i:nth-child(3) { left: 10px; bottom: -60px; animation: fg-m1 8s ease-in-out infinite alternate-reverse; }
.fg-amostra em { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; box-shadow: 0 0 0 2px rgba(255,255,255,.6); }
@keyframes fg-m1 { to { transform: translate(24px, 14px); } }
@keyframes fg-m2 { to { transform: translate(-20px, 18px); } }
@media (prefers-reduced-motion: reduce) { .fg-amostra i { animation: none; } }
`

function paraDataUrl(file){
  return new Promise((ok,falha)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>falha(new Error('Não foi possível ler a imagem.'));r.readAsDataURL(file)})
}

// `soPrevia` serve o site da Convecta: mostra so o telemovel com a app
// aberta e, por cima dele, o interruptor de mudar o design. Sem a coluna
// do editor. Quem visita convecta.pt nao quer um editor — quer ver a app
// da barbearia e perceber, em dois segundos, que a pode pintar.
export function DesignTab({biz,onGuardado,demo=false,soPrevia=false}){
  // Esta pagina nasceu no super admin, que se usa num computador. Aqui e o
  // barbeiro que a abre, e o barbeiro tem o telemovel na mao.
  const telemovel=useIsMobile()
  // No telemovel a pre-visualizacao abre-se por cima, a pedido.
  const[previaAberta,setPreviaAberta]=useState(false)
  const[larguraPrevia,setLarguraPrevia]=useState(()=>larguraDaPrevia())
  // Comeca no logotipo: e o caminho curto de quem nao quer escolher nada.
  const[painel,setPainel]=useState('marca')
  const[gaveta,setGaveta]=useState(false)
  const chaveGuia=`${CHAVE_TUTORIAL}:${biz?.id||''}`
  const[tema,setTema]=useState(()=>structuredClone(TEMA_OMISSAO))
  const[info,setInfo]=useState({tagline:'',description:'',coverImageUrl:'',
    amenities:[],social:{instagram:'',facebook:'',tiktok:''},loyalty:{...LOYALTY_OMISSAO}})
  const[settingsAtuais,setSettingsAtuais]=useState(null)
  const[carregando,setCarregando]=useState(true),[guardando,setGuardando]=useState(false)
  const[erro,setErro]=useState(''),[sucesso,setSucesso]=useState(false)
  const[copiado,setCopiado]=useState(false),[aEnviar,setAEnviar]=useState(false)

  // O listBusinesses não traz a coluna `settings`, e é lá que vivem os horários
  // e os contactos. Buscamos o registo completo para fundir em vez de esmagar.
  useEffect(()=>{
    let vivo=true
    ;(demo?getBusinessPublico({id:biz.id}):getBusiness(biz.id))
      .then(b=>{
        if(!vivo)return
        const s=b?.settings||{}
        setSettingsAtuais(s)
        setTema(normalizarTema(s.theme))
        setInfo({
          tagline:s.tagline||'', description:s.description||'',
          coverImageUrl:s.coverImageUrl||'',
          amenities:Array.isArray(s.amenities)?s.amenities:[],
          social:{instagram:'',facebook:'',tiktok:'',...(s.social||{})},
          loyalty:{...LOYALTY_OMISSAO,...(s.loyalty||{})},
        })
      })
      .catch(e=>setErro('Não foi possível carregar: '+e.message))
      .finally(()=>{if(vivo)setCarregando(false)})
    return()=>{vivo=false}
  },[biz.id])

  useEffect(()=>{
    for(const f of new Set([tema.fonts.heading,tema.fonts.body]))carregarFonteGoogle(f)
    // As vizinhas já ficam carregadas: com as setas, a troca é instantânea.
    for(const k of ['heading','body']){const i=FONTES.indexOf(tema.fonts[k]);if(i<0)continue;for(const d of [-1,1])carregarFonteGoogle(FONTES[(i+d+FONTES.length)%FONTES.length])}
  },[tema.fonts.heading,tema.fonts.body])

  const guardadoTema=settingsAtuais?normalizarTema(settingsAtuais.theme):null
  const guardadoInfo=settingsAtuais?{
    tagline:settingsAtuais.tagline||'', description:settingsAtuais.description||'',
    coverImageUrl:settingsAtuais.coverImageUrl||'',
    amenities:Array.isArray(settingsAtuais.amenities)?settingsAtuais.amenities:[],
    social:{instagram:'',facebook:'',tiktok:'',...(settingsAtuais.social||{})},
    loyalty:{...LOYALTY_OMISSAO,...(settingsAtuais.loyalty||{})},
  }:null
  const [iconeAEnviar,setIconeAEnviar]=useState(false)
  // Os codigos hexadecimais so aparecem a quem os pede. Ver CtxCodigos.
  const [codigosDeCor,setCodigosDeCor]=useState(false)
  // O que se diz depois de encolher uma foto grande. Sem isto, a pessoa
  // larga um ficheiro de 4 MB e não percebe porque é que ficou nítido na
  // mesma — nem que o trabalho foi feito.
  const [iconeEncolhido,setIconeEncolhido]=useState('')
  // O logotipo (na forma dele) vive na coluna businesses.logo_url; o icone
  // quadrado vive em settings.theme.favicon. Os dois saem do mesmo ficheiro.
  const [logoUrl,setLogoUrl]=useState(biz.logo_url||'')
  const [logoGravado,setLogoGravado]=useState(biz.logo_url||'')
  const [logoOriginal,setLogoOriginal]=useState(null)
  const bizVisto={...biz,logo_url:logoUrl}
  const alterado=guardadoTema&&(JSON.stringify(tema)!==JSON.stringify(guardadoTema)
    ||JSON.stringify(info)!==JSON.stringify(guardadoInfo)||logoUrl!==logoGravado)
  // Alterações por publicar não se perdem ao fechar ou recarregar o separador:
  // o browser pergunta antes (auditoria 16/10/2026).
  useEffect(()=>{
    if(!alterado||demo||soPrevia)return
    const h=e=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',h)
    return()=>window.removeEventListener('beforeunload',h)
  },[alterado,demo,soPrevia])
  // O endereço (15/10/2026): cada negócio, ligado ou não, tem o seu.
  const[slugAtual,setSlugAtual]=useState(biz.slug||'')
  const[novoSlug,setNovoSlug]=useState(biz.slug||'')
  const[aMudarEndereco,setAMudarEndereco]=useState(false)
  const[erroEndereco,setErroEndereco]=useState('')
  const endereco=biz.domain||`${slugAtual||'barbearia'}.${DOMINIO_BASE}`
  const limparSlug=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-]+/g,'-').replace(/-{2,}/g,'-').replace(/^-/,'').slice(0,40)
  async function mudarEndereco(){
    const s=novoSlug.replace(/-+$/,'')
    setErroEndereco('')
    if(!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s)){setErroEndereco('Usa 3 a 40 letras, números ou hífens.');return}
    if(['www','admin','administrador','api','app','convecta','demo','site'].includes(s)){setErroEndereco('Esse endereço não está disponível.');return}
    setAMudarEndereco(true)
    try{await updateBusiness(biz.id,{slug:s});setSlugAtual(s);setNovoSlug(s)}
    catch(e){setErroEndereco(/duplicate|unique|23505/i.test(e.message)?'Esse endereço já está ocupado. Experimenta outro.':'Não foi possível mudar: '+e.message)}
    finally{setAMudarEndereco(false)}
  }

  // Rodar o telemovel com a pre-visualizacao aberta muda o que cabe no ecra.
  useEffect(()=>{
    if(!telemovel)return
    const medir=()=>setLarguraPrevia(larguraDaPrevia())
    medir()
    window.addEventListener('resize',medir)
    window.addEventListener('orientationchange',medir)
    return()=>{window.removeEventListener('resize',medir);window.removeEventListener('orientationchange',medir)}
  },[telemovel])

  // Com a folha aberta, a pagina por baixo nao se mexe — senao ao arrastar o
  // dedo dentro do telemovel de exemplo arrastava-se tambem o formulario.
  useEffect(()=>{
    if(!previaAberta)return
    const antes=document.body.style.overflow
    document.body.style.overflow='hidden'
    const aoTeclar=e=>{if(e.key==='Escape')setPreviaAberta(false)}
    window.addEventListener('keydown',aoTeclar)
    return()=>{document.body.style.overflow=antes;window.removeEventListener('keydown',aoTeclar)}
  },[previaAberta])

  const cor=(k,v)=>{setTema(t=>({...t,colors:{...t.colors,[k]:v}}));setSucesso(false)}
  // Cores de um elemento só (tocar na pré-visualização).
  const[alvoEdicao,setAlvoEdicao]=useState(null)
  const[tocarParaMudar,setTocarParaMudar]=useState(true)
  const elemento=(k,v)=>{setTema(t=>({...t,elementos:{...(t.elementos||{}),[k]:v}}));setSucesso(false)}
  const mudarPeca=(chave,k,v)=>{setTema(t=>({...t,pecas:{...(t.pecas||{}),[chave]:{...((t.pecas||{})[chave]||{}),[k]:v}}}));setSucesso(false)}
  const reporPeca=chave=>{setTema(t=>{const p={...(t.pecas||{})};delete p[chave];return{...t,pecas:p}});setSucesso(false)}
  const reporElementos=ks=>{setTema(t=>{const e={...(t.elementos||{})};ks.forEach(k=>delete e[k]);return{...t,elementos:e}});setSucesso(false)}
  const fundo=(patch)=>{setTema(t=>({...t,background:{...t.background,...patch}}));setSucesso(false)}
  // Escolher um gradiente muda tambem as cores do site, como um «estilo».
  const escolherGradiente=(id)=>{const g=GRADIENTES[id];if(!g)return
    // Tudo passa a seguir a paleta nova: as cores pintadas peca a peca
    // (tocar para mudar) ficavam por cima e faziam texto escuro em fundo
    // escuro, como o cartao do pack.
    setTema(t=>({...t,colors:{...t.colors,...g.cores},elementos:{},pecas:{},background:{...t.background,ativo:true,tipo:'gradiente',gradiente:id}}));setSucesso(false)}
  const fonte=(k,v)=>{setTema(t=>({...t,fonts:{...t.fonts,[k]:v}}));setSucesso(false)}
  // 05/12/2026: ▲ ▼ ao lado da letra — passa à anterior/seguinte sem abrir a lista.
  const passoFonte=(k,d)=>{const L=FONTES.length,i=FONTES.indexOf(tema.fonts[k]);fonte(k,FONTES[(((i<0?0:i+d))%L+L)%L])}
  const raiz=(k,v)=>{setTema(t=>({...t,[k]:v}));setSucesso(false)}
  const inf=(k,v)=>{setInfo(i=>({...i,[k]:v}));setSucesso(false)}

  /*
   * A capa tinha o mesmo defeito do ícone: recusava acima de 4 MB, e uma
   * fotografia de telemóvel passa isso à vontade. Pior — o upload já
   * encolhia a imagem lá dentro, por isso a recusa acontecia por causa de
   * um tamanho que nunca chegaria a ser enviado.
   */
  async function enviarCapa(ficheiros){
    const original=Array.isArray(ficheiros)?ficheiros[0]:ficheiros?.target?.files?.[0]; if(!original)return
    setAEnviar(true);setErro('')
    try{
      const file=await reduzirParaTamanho(original,4*1024*1024)
      inf('coverImageUrl',demo?await paraDataUrl(file):await uploadBusinessAsset(biz.id,file,'capa')) }
    catch(err){setErro('Upload falhou: '+err.message+(/bucket|not found/i.test(err.message)?' — falta correr o STORAGE_SETUP.sql.':''))}
    finally{setAEnviar(false)}
  }

  /*
   * O ícone.
   *
   * Recusava tudo acima de 1 MB — e a fotografia que um barbeiro tira ao
   * logótipo com o telemóvel tem quatro ou cinco. A pessoa ficava com uma
   * mensagem a dizer o que estava mal e nenhuma forma de o resolver sem ir
   * procurar um site de comprimir imagens. A maior parte não vai: desiste
   * do ícone.
   *
   * Agora encolhe-se. E diz-se o que aconteceu, porque um trabalho feito em
   * silêncio parece um trabalho não feito.
   */
  /*
   * O barbeiro larga o logotipo como o tem — foto do cartao, print, PNG com
   * margens. O prepararLogotipo le a imagem, corta as margens, limpa o fundo
   * e devolve dois ficheiros: o logotipo na forma dele (para o topo da app)
   * e o icone quadrado (para o ecra do telemovel). «Usar como está» envia a
   * imagem sem mexer, para quando a leitura nao acerta.
   */
  async function enviarIcone(ficheiros,semAjuste=false){
    const original=Array.isArray(ficheiros)?ficheiros[0]:ficheiros?.target?.files?.[0]; if(!original)return
    setIconeAEnviar(true);setErro('');setIconeEncolhido('')
    try{
      let logo=original,icone=original,ajustes=[],pequeno=false
      if(!semAjuste)({logo,icone,ajustes,pequeno}=await prepararLogotipo(original))
      logo=await reduzirParaTamanho(logo,1024*1024)
      icone=await reduzirParaTamanho(icone,1024*1024)
      const [urlLogo,urlIcone]=await Promise.all(demo
        ?[paraDataUrl(logo),paraDataUrl(icone)]
        :[uploadBusinessAsset(biz.id,logo,'logotipo'),uploadBusinessAsset(biz.id,icone,'icone')])
      setLogoUrl(urlLogo);raiz('favicon',urlIcone);setLogoOriginal(original)
      const frases=semAjuste?['Ficou a imagem tal como a enviaste.']:(ajustes.length?ajustes:['O teu logótipo já estava perfeito — não foi preciso mexer.'])
      if(pequeno)frases.push('O logótipo tem pouca resolução e pode ficar um pouco desfocado. Se tiveres uma versão maior, usa essa.')
      setIconeEncolhido(frases.join(' '))
    }
    catch(err){setErro('Upload falhou: '+err.message+(/bucket|not found/i.test(err.message)?' — falta correr o STORAGE_SETUP.sql.':''))}
    finally{setIconeAEnviar(false)}
  }

  async function guardar(){
    if(demo)return
    setGuardando(true);setErro('');setSucesso(false)
    try{
      // As definicoes lidas de novo antes de gravar: o cartao de fidelidade,
      // os packs e o resto vivem noutras paginas e podem ter mudado desde que
      // esta abriu. Gravar a copia antiga apagava-os.
      let base=settingsAtuais||{},linha=null
      try{linha=await getBusiness();base=linha?.settings||base}catch{}
      // Num negócio ligado, o nome do site é também o nome do negócio (o que
      // aparece no topo do painel para trocar entre os dois).
      const ligado=linha?.grupo_id&&linha.grupo_id!==linha.id
      const nomeNovo=(tema.appName||'').trim()
      await updateBusiness(biz.id,{...(logoUrl!==logoGravado?{logo_url:logoUrl}:{}),...(ligado&&nomeNovo?{name:nomeNovo}:{}),settings:{...base,
        theme:tema, tagline:info.tagline, description:info.description,
        coverImageUrl:info.coverImageUrl, amenities:info.amenities,
        social:info.social}})
      setSettingsAtuais(s=>({...(s||{}),theme:tema,...info}))
      setLogoGravado(logoUrl)
      setSucesso(true);onGuardado?.()
    }catch(e){setErro('Não foi possível guardar: '+e.message)}
    finally{setGuardando(false)}
  }

  function copiar(){
    navigator.clipboard?.writeText('https://'+endereco)
      .then(()=>{setCopiado(true);setTimeout(()=>setCopiado(false),1800)}).catch(()=>{})
  }

  if(carregando)return<div style={{display:'flex',justifyContent:'center',padding:70}}><Spin size={30}/></div>

  /*
   * As cores do painel sao para fundo escuro (T e quase branco). Dentro do
   * site da Convecta, que e claro, o "Site de demonstracao" ficava branco
   * sobre branco — lia-se mal ou nao se lia. Com soPrevia usa-se a tinta do
   * site: #17171B no titulo, #5A5A63 no resto. Sao os mesmos valores do
   * --cv-ink e --cv-ink-2 de convecta.pt, para nao haver dois pretos.
   */
  const tintaForte=soPrevia?'#17171B':T
  const tintaFraca=soPrevia?'#5A5A63':T2

  /* A pre-visualizacao e o site verdadeiro. No computador vive ao lado,
     fixa; no telemovel fica por baixo do formulario. Tocar num elemento abre
     a cor dele por cima do telemovel. Com soPrevia e a pagina toda. */
  const blocoPrevia=(
      <div style={soPrevia?{width:'100%'}
        :telemovel?(demo?{order:-1,marginBottom:4}:{marginTop:26}):{position:'sticky',top:20}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,marginBottom:10}}>
          <div style={{fontSize:soPrevia?16:15,color:tintaForte,fontWeight:700}}>
            {demo?'Site de demonstração':(alterado?'Por guardar':'O teu site')}
          </div>
          <label style={{display:'flex',alignItems:'center',gap:8,fontSize:soPrevia?16:14,
            color:tintaForte,fontWeight:soPrevia?600:400,cursor:'pointer'}}>
            Tocar para mudar
            <Interruptor claro={soPrevia} ligado={tocarParaMudar} onChange={v=>{setTocarParaMudar(v);if(!v)setAlvoEdicao(null)}}/>
          </label>
        </div>
        <div data-tour="site-previa" style={{display:'flex',justifyContent:'center',position:'relative'}}>
          <Telemovel largura={telemovel?larguraPrevia:292}>
            <PreviaReal endereco={endereco} tema={tema} info={info} logoUrl={logoUrl}
              editar={tocarParaMudar} onEditar={setAlvoEdicao}/>
          </Telemovel>
          {/* As cores abrem por cima do telemovel, onde o barbeiro esta a olhar. */}
          {alvoEdicao&&(
            <div style={{position:'absolute',left:'50%',transform:'translateX(-50%)',bottom:8,
              width:telemovel?'min(100%, 380px)':340,maxHeight:'70%',display:'flex',zIndex:5}}>
              <div style={{width:'100%'}}>
                <EditorDePeca peca={alvoEdicao} tema={tema} onMudar={mudarPeca}
                  onNome={v=>raiz('appName',v)} nomeDeSistema={biz.name}
                  onRepor={reporPeca} onFechar={()=>setAlvoEdicao(null)}/>
              </div>
            </div>
          )}
        </div>
      </div>
  )

  const paineis=(
    <>
        {painel==='cabecalho'&&(
          <EscolherCabecalho valor={tema.cabecalho||'classico'}
            onEscolher={id=>{setTema(t=>({...t,cabecalho:id}));setSucesso(false)}}/>
        )}

        {painel==='sugestao'&&(
          <SugestaoDesign biz={bizVisto} logo={logoUrl||tema.favicon} endereco={endereco}
            irParaMarca={()=>setPainel('marca')}
            onExperimentar={p=>{setTema(t=>({...t,colors:{...t.colors,...p.colors},fonts:{...t.fonts,...p.fonts},radius:p.radius}));setSucesso(false)}}/>
        )}

        {painel==='cores'&&(
          <Card>
            <div style={{fontWeight:700,fontSize:15,color:T,marginBottom:4}}>Cores</div>
            <div style={{height:8}}/>
            <CtxCodigos.Provider value={codigosDeCor}>
              {CAMPOS_COR.map(c=><LinhaCor key={c.k} campo={c} valor={tema.colors[c.k]} onChange={v=>cor(c.k,v)}/>)}
            </CtxCodigos.Provider>
            <button type="button" onClick={()=>setCodigosDeCor(v=>!v)}
              style={{marginTop:12,background:'none',border:'none',padding:0,cursor:'pointer',
                font:'inherit',fontSize:14,color:T3,textDecoration:'underline'}}>
              {codigosDeCor?'Esconder os códigos de cor':'Tenho o código da minha cor (ex.: #C9A227)'}
            </button>
          </Card>
        )}

        {painel==='fundo'&&(
          <Card>
            <div style={{fontWeight:700,fontSize:15,color:T,marginBottom:4}}>Fundo animado</div>
            <div style={{height:8}}/>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',
              padding:'12px 0',borderBottom:`1px solid ${BD}`}}>
              <div>
                <div style={{fontSize:14,fontWeight:600,color:T}}>Ligado</div>
              </div>
              <Interruptor ligado={tema.background.ativo}
                onChange={v=>fundo({ativo:v})}/>
            </div>

            {tema.background.ativo&&<>
              {/* Dois tipos: as linhas de luz de sempre, ou um gradiente que
                  se mexe (os sete da concorrencia). O gradiente traz as cores
                  do site que combinam com ele. */}
              <style dangerouslySetInnerHTML={{__html:CSS_FG}}/>
              <div className="fg-seg">
                <button type="button" className={tema.background.tipo!=='gradiente'?'on':''} onClick={()=>fundo({tipo:'linhas'})}>Linhas de luz</button>
                <button type="button" className={tema.background.tipo==='gradiente'?'on':''} onClick={()=>escolherGradiente(tema.background.gradiente||'brasa')}>Gradiente</button>
              </div>
              {tema.background.tipo==='gradiente'?(
                <div className="fg-grelha">
                  {Object.entries(GRADIENTES).map(([id,g])=>(
                    <button key={id} type="button" className={`fg-opcao${tema.background.gradiente===id?' on':''}`} onClick={()=>escolherGradiente(id)}>
                      <span className="fg-amostra" style={{background:g.base}}>
                        <i style={{background:g.manchas[0]}}/><i style={{background:g.manchas[1]}}/><i style={{background:g.manchas[2]}}/>
                        <em style={{background:g.cores.gold}}/>
                      </span>
                      <span>{g.l}</span>
                    </button>
                  ))}
                </div>
              ):(
              <LinhaCor campo={{l:'Cor das linhas',d:'branco é o do exemplo'}}
                valor={tema.background.cor} onChange={v=>fundo({cor:v})}/>
              )}

              <div style={{padding:'14px 0',borderBottom:`1px solid ${BD}`}}>
                <Lbl>Intensidade — {Math.round(tema.background.intensidade*100)}%</Lbl>
                <input type="range" min="5" max="100" step="5"
                  value={Math.round(tema.background.intensidade*100)}
                  onChange={e=>fundo({intensidade:Number(e.target.value)/100})}
                  style={{width:'100%',accentColor:Y}}/>
              </div>

              <div style={{padding:'14px 0'}}>
                <Lbl>Velocidade — {tema.background.velocidade.toFixed(1)}×</Lbl>
                <input type="range" min="2" max="30" step="1"
                  value={Math.round(tema.background.velocidade*10)}
                  onChange={e=>fundo({velocidade:Number(e.target.value)/10})}
                  style={{width:'100%',accentColor:Y}}/>
              </div>

              {tema.background.tipo!=='gradiente'&&<PreviaFundo cor={tema.background.cor} fundo={tema.colors.bg}
                intensidade={tema.background.intensidade} velocidade={tema.background.velocidade}/>}
            </>}
          </Card>
        )}

        {painel==='tipo'&&(
          <Card>
            <div style={{fontWeight:700,fontSize:15,color:T,marginBottom:16}}>Tipografia e forma</div>
            <div style={{display:'grid',gridTemplateColumns:telemovel?'1fr':'1fr 1fr',gap:16,marginBottom:18}}>
              <div>
                <Lbl>Letra dos títulos</Lbl>
                <div style={{display:'flex',gap:6,alignItems:'stretch'}}><Sel value={tema.fonts.heading} onChange={e=>fonte('heading',e.target.value)} style={{flex:1,minWidth:0,fontFamily:`'${tema.fonts.heading}', sans-serif`,fontSize:15}}>
                  {GRUPOS_FONTES.map(g=><optgroup key={g.grupo} label={g.grupo}>{g.fontes.map(([f])=><option key={f} value={f} style={{background:W2}}>{f}</option>)}</optgroup>)}{!FONTES.includes(tema.fonts.heading)&&<option value={tema.fonts.heading}>{tema.fonts.heading}</option>}
                </Sel><div style={{display:'flex',flexDirection:'column',gap:2}}><button type="button" title="Letra anterior" aria-label="Letra anterior" onClick={()=>passoFonte('heading',-1)} style={{flex:1,width:38,border:`1px solid ${BD}`,borderRadius:7,background:W,cursor:'pointer',fontSize:11,lineHeight:1,color:T,padding:0}}>▲</button><button type="button" title="Letra seguinte" aria-label="Letra seguinte" onClick={()=>passoFonte('heading',1)} style={{flex:1,width:38,border:`1px solid ${BD}`,borderRadius:7,background:W,cursor:'pointer',fontSize:11,lineHeight:1,color:T,padding:0}}>▼</button></div></div>
              </div>
              <div>
                <Lbl>Letra do texto</Lbl>
                <div style={{display:'flex',gap:6,alignItems:'stretch'}}><Sel value={tema.fonts.body} onChange={e=>fonte('body',e.target.value)} style={{flex:1,minWidth:0,fontFamily:`'${tema.fonts.body}', sans-serif`,fontSize:15}}>
                  {GRUPOS_FONTES.map(g=><optgroup key={g.grupo} label={g.grupo}>{g.fontes.map(([f])=><option key={f} value={f} style={{background:W2}}>{f}</option>)}</optgroup>)}{!FONTES.includes(tema.fonts.body)&&<option value={tema.fonts.body}>{tema.fonts.body}</option>}
                </Sel><div style={{display:'flex',flexDirection:'column',gap:2}}><button type="button" title="Letra anterior" aria-label="Letra anterior" onClick={()=>passoFonte('body',-1)} style={{flex:1,width:38,border:`1px solid ${BD}`,borderRadius:7,background:W,cursor:'pointer',fontSize:11,lineHeight:1,color:T,padding:0}}>▲</button><button type="button" title="Letra seguinte" aria-label="Letra seguinte" onClick={()=>passoFonte('body',1)} style={{flex:1,width:38,border:`1px solid ${BD}`,borderRadius:7,background:W,cursor:'pointer',fontSize:11,lineHeight:1,color:T,padding:0}}>▼</button></div></div>
              </div>
            </div>
            <Lbl>Arredondamento dos cantos — {tema.radius}px</Lbl>
            <input type="range" min="0" max="28" value={tema.radius}
              onChange={e=>raiz('radius',Number(e.target.value))}
              style={{width:'100%',accentColor:Y,cursor:'pointer',marginTop:8}}/>
          </Card>
        )}

        {painel==='info'&&(
          <Card>
            <div style={{fontWeight:700,fontSize:15,color:T,marginBottom:16}}>Conteúdo</div>
            <div style={{display:'flex',flexDirection:'column',gap:15}}>
              <div>
                <Lbl>Slogan</Lbl>
                <Inp value={info.tagline} onChange={e=>inf('tagline',e.target.value)}
                  placeholder="Tradição e precisão desde 1998"/>
              </div>
              <div>
                <Lbl>Descrição</Lbl>
                <textarea value={info.description} onChange={e=>inf('description',e.target.value)}
                  placeholder={`${nicho().f === 'a' ? 'Uma' : 'Um'} ${nicho().casa} com atenção ao detalhe, no coração da cidade.`}
                  style={{width:'100%',padding:10,borderRadius:8,border:`1px solid ${BD}`,
                    background:'rgba(255,255,255,.04)',color:T,fontSize:14,fontFamily:'inherit',
                    resize:'vertical',minHeight:70,outline:'none'}}/>
              </div>
              <div>
                <Lbl>Imagem de capa</Lbl>
                <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
                  <Largar onFicheiros={enviarCapa} aEnviar={aEnviar} titulo="Larga aqui"
                    style={{flex:1,display:'flex',alignItems:'center',gap:12,padding:8}}>
                    <div style={{width:82,height:52,borderRadius:9,flexShrink:0,border:`1px solid ${BD}`,
                      background:info.coverImageUrl?`url(${info.coverImageUrl}) center/cover`:W2,
                      display:'grid',placeItems:'center',fontSize:14,color:T3}}>
                      {!info.coverImageUrl&&(aEnviar?<Spin size={14}/>:'sem imagem')}
                    </div>
                  </Largar>
                  {info.coverImageUrl&&(
                    <Btn v="ghost" style={{fontSize:14}} onClick={()=>inf('coverImageUrl','')}>Remover</Btn>
                  )}
                </div>
              </div>
              <div>
                <Lbl>Comodidades</Lbl>
                <Comodidades lista={info.amenities} onChange={v=>inf('amenities',v)}/>
              </div>
              <div style={{display:'grid',gridTemplateColumns:telemovel?'1fr':'1fr 1fr 1fr',gap:12,paddingTop:12,borderTop:`1px solid ${BD}`}}>
                {['instagram','facebook','tiktok'].map(r=>(
                  <div key={r}>
                    <Lbl>{r[0].toUpperCase()+r.slice(1)}</Lbl>
                    <Inp value={info.social[r]||''} onChange={e=>inf('social',{...info.social,[r]:e.target.value})}
                      placeholder="@utilizador"/>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {painel==='galeria'&&<PainelGaleria biz={biz}/>}

        {painel==='marca'&&(
          <Card>
            <div style={{fontWeight:700,fontSize:15,color:T,marginBottom:16}}>Marca</div>
            <div style={{display:'flex',flexDirection:'column',gap:15}}>
              <div>
                <Lbl>Nome {nicho().da}</Lbl>
                <Inp value={tema.appName} onChange={e=>raiz('appName',e.target.value)}
                  placeholder={biz.name||`Nome ${nicho().da}`}/>
              </div>
              {!biz.domain&&!demo&&(
                <div>
                  <Lbl>Endereço do site</Lbl>
                  <div style={{display:'flex',alignItems:'center',gap:6}}>
                    <Inp value={novoSlug} onChange={e=>{setNovoSlug(limparSlug(e.target.value));setErroEndereco('')}} style={{flex:1,minWidth:0}}/>
                    <span style={{color:T2,fontSize:14,whiteSpace:'nowrap'}}>.{DOMINIO_BASE}</span>
                  </div>
                  {novoSlug.replace(/-+$/,'')!==slugAtual&&(
                    <div style={{display:'flex',alignItems:'center',gap:10,marginTop:8,flexWrap:'wrap'}}>
                      <button type="button" className="ms-publicar" disabled={aMudarEndereco} onClick={mudarEndereco}>
                        {aMudarEndereco?'A mudar…':'Mudar endereço'}
                      </button>
                      <span style={{color:T2,fontSize:13}}>O link antigo deixa de funcionar.</span>
                    </div>
                  )}
                  {erroEndereco&&<div style={{color:'#e5484d',fontSize:13,marginTop:6}}>{erroEndereco}</div>}
                </div>
              )}
              <div>
                <Lbl>Logótipo</Lbl>
                <div style={{display:'flex',gap:12,alignItems:'flex-start',flexWrap:'wrap'}}>
                  {/* Era um quadrado de 64 e, com logótipo lá dentro, não
                      havia nada a dizer que aquilo recebia ficheiros: quem
                      arrastava falhava o alvo por dois dedos e o browser
                      abria a imagem noutro separador. Passa a ter o tamanho
                      e a frase da capa. */}
                  <Largar onFicheiros={f=>enviarIcone(f)} aEnviar={iconeAEnviar} titulo="Larga aqui" dataTour="site-logotipo"
                    style={{flex:1,minWidth:240,display:'flex',alignItems:'center',gap:12,padding:8}}>
                    <div style={{width:82,height:64,borderRadius:9,flexShrink:0,border:`1px solid ${BD}`,
                      background:BG,display:'grid',placeItems:'center',overflow:'hidden'}}>
                      {iconeAEnviar
                        ?<Spin size={16}/>
                        :(logoUrl||tema.favicon)
                          ?<img src={logoUrl||tema.favicon} alt="" style={{maxHeight:'100%',maxWidth:'100%',objectFit:'contain'}}/>
                          :<span style={{fontSize:14,color:T3}}>sem logótipo</span>}
                    </div>
                  </Largar>
                  {tema.favicon&&!iconeAEnviar&&(
                    <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:3}}>
                      <img src={tema.favicon} alt="" style={{width:44,height:44,borderRadius:10,objectFit:'cover',border:`1px solid ${BD}`}}/>
                      <span style={{fontSize:14,color:T3}}>ícone</span>
                    </div>
                  )}
                  {/* Ocupa a linha inteira, por baixo do logótipo: ao lado, num
                      ecrã mais estreito (iPad), as escolhas saíam da caixa e
                      ficavam por baixo do telemóvel da prévia (12/10/2026). */}
                  <div style={{flex:'1 1 100%',minWidth:0}}>
                    {iconeEncolhido&&
                      <div style={{marginTop:10,padding:'9px 11px',borderRadius:9,lineHeight:1.5,
                        background:`${G}12`,border:`1px solid ${G}35`,fontSize:14,color:T2}}>
                        {iconeEncolhido}
                      </div>}
                    {/*
                      * O FUNDO DO LOGOTIPO (decisao do Diogo, 12/10/2026).
                      * O site recorta o fundo e poe o desenho solto sobre o
                      * tema — fica bem na maioria, mas ha logotipos que
                      * ficam a boiar. Quem nao quiser escolhe «Num circulo»:
                      * a imagem inteira, como a mandou, dentro de um circulo.
                      */}
                    {(logoUrl||tema.favicon)&&!iconeAEnviar&&(
                      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(190px, 1fr))',gap:8,marginTop:10}}>
                        {[{v:'transparente',l:'Fundo transparente',s:'O desenho solto, sobre o site'},{v:'circulo',l:'Num círculo',s:'A imagem inteira, como está'}].map(o=>{
                          const on=(tema.logoFundo||'transparente')===o.v
                          return(
                            <button key={o.v} type="button" onClick={()=>raiz('logoFundo',o.v)} aria-pressed={on}
                              style={{minWidth:0,display:'flex',alignItems:'center',gap:10,padding:'9px 11px',borderRadius:12,cursor:'pointer',font:'inherit',textAlign:'left',
                                border:`1px solid ${on?G:BD}`,background:on?`${G}14`:'transparent',color:T}}>
                              <span style={{width:36,height:36,flexShrink:0,borderRadius:o.v==='circulo'?999:8,overflow:'hidden',display:'grid',placeItems:'center',
                                background:o.v==='circulo'?'#fff':'transparent',border:o.v==='circulo'?`1px solid ${BD}`:0}}>
                                <img src={logoUrl||tema.favicon} alt="" style={{width:o.v==='circulo'?'80%':'100%',height:o.v==='circulo'?'80%':'100%',objectFit:'contain'}}/>
                              </span>
                              <span style={{display:'grid',gap:1,minWidth:0}}><b style={{fontSize:14,fontWeight:600}}>{o.l}</b><span style={{fontSize:13,color:T3}}>{o.s}</span></span>
                            </button>
                          )})}
                      </div>
                    )}
                    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>
                      {logoOriginal&&!iconeAEnviar&&
                        <Btn v="ghost" style={{padding:'7px 10px',fontSize:14}}
                          onClick={()=>enviarIcone([logoOriginal],true)}>Usar a imagem como está</Btn>}
                      {(logoUrl||tema.favicon)&&
                        <Btn v="secondary" style={{padding:'7px 12px',fontSize:14,whiteSpace:'normal',textAlign:'left',maxWidth:'100%'}}
                          onClick={()=>setPainel('sugestao')}>Ver design de acordo com este logótipo</Btn>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        )}
    </>
  )

  if(soPrevia)return blocoPrevia


  /*
   * NO TELEMOVEL O EDITOR E O DA CONCORRENCIA (decisao do Diogo, 09/10/2026):
   * o site ocupa o ecra, «Publicar» fica em cima, e os paineis abrem numa
   * gaveta por cima do telemovel, a partir de uma barra de icones em baixo.
   * Ve-se sempre o resultado enquanto se mexe. No computador fica a grelha
   * de sempre: controlos a esquerda, telemovel fixo a direita.
   */
  if(telemovel&&!demo){
    /* 22/12/2026 (Diogo: «muito confuso»): oito separadores passaram a quatro.
       Tudo o que muda o aspeto (estilos, tema, cores, fundo, letra) vive em
       «Aspeto», com pastilhas por cima dentro da gaveta. */
    const VISUAL=[{id:'sugestao',l:'Estilos'},{id:'cabecalho',l:'Tema'},{id:'cores',l:'Cores'},{id:'fundo',l:'Fundo'},{id:'tipo',l:'Letra'}]
    const eVisual=VISUAL.some(v=>v.id===painel)
    const ABAS=[
      {id:'aspeto',l:'Aspeto',I:Palette},{id:'marca',l:'Logótipo',I:ImagemIco},{id:'info',l:'Conteúdo',I:LayoutList},{id:'galeria',l:'Fotos',I:Images},
    ]
    // O telemovel inteiro tem de caber entre a barra de cima (56), a linha do
    // Publicar (48), o «Tocar para mudar» (36) e a barra do editor (66).
    // A altura do desenho e ~2,1 vezes a largura.
    const larguraEditor=Math.max(190,Math.min(larguraPrevia,Math.floor(((typeof window!=='undefined'?window.innerHeight:780)-230)/2.1),300))
    const abrir=id=>{setPainel(id==='aspeto'?(eVisual?painel:'sugestao'):id);setGaveta(true);try{window.scrollTo({top:0,behavior:'smooth'})}catch{}}
    const rotulo=eVisual?'Aspeto':(ABAS.find(a=>a.id===painel)?.l||'')
    const abaOn=a=>gaveta&&(a.id==='aspeto'?eVisual:painel===a.id)
    return(
      <div className="ms">
        <style dangerouslySetInnerHTML={{__html:CSS_MS}}/>
        <TourDemo passos={PASSOS_GUIA} chave={chaveGuia} ativo={!carregando}/>

        <div className="ms-topo" data-tour="site-guardar">
          <span className={alterado?'ms-estado por':'ms-estado'}>{guardando?'A publicar…':alterado?'Por publicar':'Publicado'}</span>
          <div className="ms-topo-btns">
            {alterado&&!guardando&&(
              <button type="button" className="ms-descartar" onClick={()=>{setTema(guardadoTema);setInfo(guardadoInfo);setLogoUrl(logoGravado);setSucesso(false)}}>Descartar</button>
            )}
            {!alterado&&!guardando&&<a className="ms-descartar" href={'https://'+endereco} target="_blank" rel="noreferrer">Abrir o site</a>}
            <button type="button" className="ms-publicar" disabled={guardando||!alterado} onClick={guardar}>
              {guardando?<Spin size={14}/>:null}{guardando?'':'Publicar'}
            </button>
          </div>
        </div>

        {erro&&<div className="ms-erro">{erro}</div>}

        <div className="ms-palco" data-tour="site-previa" onClick={()=>setGaveta(false)}>
          <div onClick={e=>e.stopPropagation()}>
            <Telemovel largura={larguraEditor}>
              <PreviaReal endereco={endereco} tema={tema} info={info} logoUrl={logoUrl}
                editar={tocarParaMudar} onEditar={setAlvoEdicao}/>
            </Telemovel>
            {alvoEdicao&&(
              <div style={{position:'absolute',left:'50%',transform:'translateX(-50%)',bottom:8,
                width:'min(100%, 380px)',maxHeight:'70%',display:'flex',zIndex:5}}>
                <div style={{width:'100%'}}>
                  <EditorDePeca peca={alvoEdicao} tema={tema} onMudar={mudarPeca}
                    onNome={v=>raiz('appName',v)} nomeDeSistema={biz.name}
                    onRepor={reporPeca} onFechar={()=>setAlvoEdicao(null)}/>
                </div>
              </div>
            )}
          </div>
          <label className="ms-tocar" onClick={e=>e.stopPropagation()}>
            Tocar para mudar
            <Interruptor ligado={tocarParaMudar} onChange={v=>{setTocarParaMudar(v);if(!v)setAlvoEdicao(null)}}/>
          </label>
        </div>

        <div className="ms-barra" data-tour="site-separadores">
          {ABAS.map(a=>(
            <button key={a.id} type="button" className={abaOn(a)?'on':''} onClick={()=>abrir(a.id)}>
              <a.I size={21} strokeWidth={abaOn(a)?2.4:1.9}/><span>{a.l}</span>
            </button>
          ))}
        </div>

        {gaveta&&(
          <>
            <div className="ms-veu" onClick={()=>setGaveta(false)}/>
            <div className="ms-gaveta" role="dialog" aria-label={rotulo}>
              <div className="ms-gaveta-topo">
                <b>{rotulo}</b>
                <button type="button" aria-label="Fechar" onClick={()=>setGaveta(false)}>✕</button>
              </div>
              {eVisual&&(
                <div className="ms-sub">
                  {VISUAL.map(v=><button key={v.id} type="button" className={painel===v.id?'on':''} onClick={()=>setPainel(v.id)}>{v.l}</button>)}
                </div>
              )}
              <div className="ms-gaveta-corpo">{paineis}</div>
            </div>
          </>
        )}
      </div>
    )
  }

  return(
    // No computador: os controlos a esquerda, o telemovel fixo a direita.
    // No telemovel: uma coluna so — aquela segunda coluna de 360px fixos era
    // o que fazia a pagina sair do ecra para o lado.
    <div style={telemovel
      ?{display:'flex',flexDirection:'column',gap:22}
      :{display:'grid',gridTemplateColumns:'minmax(0,1fr) 360px',gap:22,alignItems:'start'}}>

      <TourDemo passos={PASSOS_GUIA} chave={chaveGuia} ativo={!carregando}/>

      <div style={{display:'flex',flexDirection:'column',gap:18,minWidth:0}}>

        {demo?(
          <Card style={{padding:'16px 20px'}}>
            <div style={{fontSize:14,color:T,fontWeight:700,marginBottom:4}}>Demonstração ao vivo</div>
            <div style={{fontSize:14,color:T2,lineHeight:1.55}}>{telemovel?'Toca numa peça do telemóvel acima e depois em «Editar». Ou escolhe as cores aqui em baixo. ':''}É exatamente o editor que tens no teu painel. Muda à vontade: nada do que fizeres aqui é gravado.</div>
          </Card>
        ):(
        /* O cartao do link saiu daqui: a faixa do painel — a mesma que estava
           no topo de todas as paginas — passou a aparecer nesta pagina e so
           nesta, e faz mais do que este cartao fazia (copiar, partilhar e
           abrir). Duas caixas com o mesmo endereco no mesmo ecra e uma a
           mais. */
        null
        )}

        {/* Eram sete separadores em duas linhas de quatro ao telemovel, porque
            lado a lado davam 45px cada e os nomes partiam-se. Agora e uma
            linha que se arrasta com o dedo, como as outras filas do painel:
            os nomes cabem inteiros e nao se gastam duas linhas de ecra. */}
        <div className="sa-tira" data-tour="site-separadores"
          style={{display:'flex',gap:3,padding:4,borderRadius:12,background:W2,border:`1px solid ${BD}`}}>
          {PAINEIS.filter(pn=>!(demo&&pn.id==='galeria')).map(pn=>(
            <button key={pn.id} onClick={()=>setPainel(pn.id)}
              style={{flex:telemovel?'0 0 auto':1,padding:telemovel?'10px 14px':'9px 6px',
                borderRadius:9,border:'none',cursor:'pointer',fontFamily:'inherit',
                fontSize:14,fontWeight:painel===pn.id?700:600,
                background:painel===pn.id?T:'transparent',
                color:painel===pn.id?W:T2,transition:'background .15s,color .15s'}}>{pn.l}</button>
          ))}
        </div>

        {paineis}

        {erro&&(
          <div style={{padding:'12px 16px',borderRadius:10,background:`${R}12`,border:`1px solid ${R}38`,
            color:R,fontSize:14,lineHeight:1.5}}>{erro}</div>
        )}

        {demo?(
        <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
          <a href="https://convecta.pt/comecar" target="_top" rel="noopener"
            style={{display:'inline-flex',alignItems:'center',gap:8,padding:'11px 20px',borderRadius:10,
              background:Y,color:'#0A0804',fontWeight:700,fontSize:14,textDecoration:'none'}}>
            Quero isto na minha barbearia
          </a>
          {alterado&&(
            <Btn v="ghost" onClick={()=>{setTema(guardadoTema);setInfo(guardadoInfo);setLogoUrl(logoGravado);setSucesso(false)}}>
              Voltar ao original
            </Btn>
          )}
          <span style={{fontSize:14,color:T3}}>Demonstração: nada é gravado.</span>
        </div>
        ):(
        <div data-tour="site-guardar" style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',justifyContent:'center'}}>
          <Btn onClick={guardar} disabled={guardando||!alterado}
            style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'11px 20px',flex:telemovel?'1 1 100%':'0 0 auto'}}>
            {guardando?<><Spin/>A guardar…</>:'Guardar design'}
          </Btn>
          <Btn v="secondary" onClick={()=>{setTema(structuredClone(TEMA_OMISSAO));setSucesso(false)}}>Repor cores</Btn>
          {alterado&&(
            <Btn v="ghost" onClick={()=>{setTema(guardadoTema);setInfo(guardadoInfo);setLogoUrl(logoGravado);setSucesso(false)}}>
              Descartar alterações
            </Btn>
          )}
          {sucesso&&<span style={{fontSize:14,color:G,fontWeight:600}}>Guardado.</span>}
          {alterado&&!sucesso&&<span style={{fontSize:14,color:T3}}>Alterações por guardar</span>}
        </div>
        )}

      </div>

      {blocoPrevia}
    </div>
  )
}

// As fotos do trabalho da barbearia: aparecem na app do cliente.
function PainelGaleria({biz}){
  const[pedir,Confirmacao]=useConfirmar()
  const[fotos,setFotos]=useState(null)
  const[aEnviar,setAEnviar]=useState(false)
  const[erro,setErro]=useState('')
  const[legenda,setLegenda]=useState({})

  async function recarregar(){
    try{ setFotos(await listGallery(biz.id)); setErro(''); window.dispatchEvent(new Event('convecta-galeria')) }
    catch(e){ setErro(/relation .* does not exist/i.test(e.message)
      ? 'A tabela da galeria ainda não existe — falta correr o GALERIA_SETUP.sql no Supabase.'
      : e.message); setFotos([]) }
  }
  useEffect(()=>{recarregar()},[biz.id])

  async function enviar(ficheiros){
    const files=Array.isArray(ficheiros)?ficheiros:[...(ficheiros?.target?.files||[])]
    if(!files.length)return
    const espaco=LIMITE_GALERIA-(fotos?.length||0)
    if(files.length>espaco)return setErro(
      espaco>0?`Só cabem mais ${espaco}. Uma galeria curta e boa vale mais do que uma longa.`
              :`A galeria já tem ${LIMITE_GALERIA} fotos. Apaga uma para acrescentar outra.`)
    setAEnviar(true);setErro('')
    try{ for(const f of files) await addGalleryPhoto(biz.id,f); await recarregar() }
    catch(err){ setErro('Upload falhou: '+err.message+(/bucket|not found/i.test(err.message)?' — falta correr o STORAGE_SETUP.sql.':'')) }
    finally{ setAEnviar(false) }
  }

  function apagar(f){
    pedir({
      titulo:'Apagar esta foto?',
      texto:'Desaparece da galeria do site dos teus clientes.',
      botao:'Apagar foto',
      aoConfirmar: async () => { try{ await deleteGalleryPhoto(f.id); await recarregar() }catch(e){ setErro(e.message) } },
    })
  }
  async function mover(f,d){ try{ await moveGalleryPhoto(biz.id,f.id,d); await recarregar() }catch(e){ setErro(e.message) } }
  async function gravarLegenda(f){
    try{ await updateGalleryPhoto(f.id,{caption:legenda[f.id]??f.caption??''}); await recarregar() }catch(e){ setErro(e.message) }
  }
  async function alternar(f){
    try{ await updateGalleryPhoto(f.id,{is_active:!f.is_active}); await recarregar() }catch(e){ setErro(e.message) }
  }

  return(
    <Card>
      <Confirmacao />
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:6}}>
        <div style={{fontWeight:700,fontSize:15,color:T}}>Galeria</div>
        <b style={{fontSize:14,color:T2}}>{fotos?.length||0} de {LIMITE_GALERIA}</b>
      </div>

      <Largar onFicheiros={enviar} multiplas aEnviar={aEnviar} titulo="Larga as fotos aqui"
        style={{padding:'22px 18px',marginBottom:16,textAlign:'center'}}>
        {aEnviar
          ?<div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:10,color:T2,fontSize:14}}>
             <Spin size={15}/> A enviar…
           </div>
          :<>
             <div style={{fontSize:14,color:T,fontWeight:600,marginBottom:3}}>Larga as fotos aqui</div>
           </>}
      </Largar>

      {erro&&<div style={{padding:'11px 13px',borderRadius:9,marginBottom:14,fontSize:14,lineHeight:1.5,
        background:`${R}10`,border:`1px solid ${R}35`,color:'#F0A0A0'}}>{erro}</div>}

      {fotos===null&&<div style={{padding:'26px 0',textAlign:'center'}}><Spin/></div>}

      {fotos!==null&&fotos.length===0&&!erro&&(
        <div style={{padding:'34px 18px',textAlign:'center',border:`1px dashed ${BD}`,borderRadius:12}}>
        </div>
      )}

      {fotos!==null&&fotos.length>0&&(
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          {fotos.map((f,i)=>(
            <div key={f.id} style={{display:'flex',gap:12,padding:10,borderRadius:12,
              border:`1px solid ${BD}`,background:BG,opacity:f.is_active?1:.5}}>
              <img src={f.image_url} alt="" style={{width:78,height:78,objectFit:'cover',borderRadius:9,flexShrink:0}}/>
              <div style={{flex:1,minWidth:0}}>
                <Inp placeholder="Legenda (opcional)" value={legenda[f.id]??f.caption??''}
                  onChange={e=>setLegenda(l=>({...l,[f.id]:e.target.value}))}
                  onBlur={()=>gravarLegenda(f)}
                  onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
                <div style={{display:'flex',gap:6,marginTop:8,flexWrap:'wrap'}}>
                  <Btn v="secondary" style={{padding:'4px 9px',fontSize:14}} disabled={i===0}
                    onClick={()=>mover(f,'cima')}>↑</Btn>
                  <Btn v="secondary" style={{padding:'4px 9px',fontSize:14}} disabled={i===fotos.length-1}
                    onClick={()=>mover(f,'baixo')}>↓</Btn>
                  <Btn v="secondary" style={{padding:'4px 9px',fontSize:14}} onClick={()=>alternar(f)}>
                    {f.is_active?'Esconder':'Mostrar'}
                  </Btn>
                  <Btn v="ghost" style={{padding:'4px 9px',fontSize:14,color:R}} onClick={()=>apagar(f)}>Apagar</Btn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

// Zona onde se pode largar uma imagem, ou carregar para escolher. Serve os
// quatro sitios que recebem fotos: logotipo, capa, icone e galeria. Aceita
// tambem colar com Ctrl+V, que e como se traz uma captura de ecra.
function Largar({onFicheiros,multiplas=false,aEnviar=false,children,style,titulo='Larga a imagem aqui',dataTour}){
  const[sobre,setSobre]=useState(false)
  const refInput=React.useRef(null)

  const soImagens=lista=>[...lista].filter(f=>f.type?.startsWith('image/'))

  function aoLargar(e){
    e.preventDefault();setSobre(false)
    if(aEnviar)return
    const fs=soImagens(e.dataTransfer?.files||[])
    if(fs.length)onFicheiros(multiplas?fs:[fs[0]])
  }
  function aoColar(e){
    if(aEnviar)return
    const fs=soImagens([...(e.clipboardData?.items||[])].map(i=>i.getAsFile?.()).filter(Boolean))
    if(fs.length){e.preventDefault();onFicheiros(multiplas?fs:[fs[0]])}
  }

  return(
    <div
      data-tour={dataTour}
      onDragOver={e=>{e.preventDefault();if(!aEnviar)setSobre(true)}}
      onDragEnter={e=>{e.preventDefault();if(!aEnviar)setSobre(true)}}
      onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setSobre(false)}}
      onDrop={aoLargar}
      onPaste={aoColar}
      onClick={()=>!aEnviar&&refInput.current?.click()}
      tabIndex={0}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();refInput.current?.click()}}}
      style={{position:'relative',borderRadius:12,cursor:aEnviar?'wait':'pointer',outline:'none',
        border:`1.5px dashed ${sobre?Y:BD}`,background:sobre?`${Y}0E`:'transparent',
        transition:'border-color .15s, background .15s',...style}}>
      <input ref={refInput} type="file" accept="image/*" multiple={multiplas} disabled={aEnviar}
        style={{display:'none'}}
        onChange={e=>{const fs=soImagens(e.target.files||[]);e.target.value='';if(fs.length)onFicheiros(fs)}}/>
      {children}
      {sobre&&(
        <div style={{position:'absolute',inset:0,borderRadius:12,display:'grid',placeItems:'center',
          background:'rgba(10,8,7,.82)',color:Y,fontSize:14,fontWeight:700,pointerEvents:'none'}}>
          {titulo}
        </div>
      )}
    </div>
  )
}


/* ── A pagina propriamente dita ────────────────────────────────────────────
   O super admin entrega o `biz` (a linha da barbearia) ao DesignTab. Aqui a
   barbearia e sempre a de quem esta ligado, por isso monta-se o `biz` a
   partir do que o painel ja tem carregado. */
export default function MeuSite() {
  const data = useStore();
  const b = data.business;

  if (!b?.id) {
    return (
      <AdminLayout>
        <div style={{ padding: 60, textAlign: 'center', color: T2 }}><Spin size={26} /></div>
      </AdminLayout>
    );
  }

  const biz = {
    id: b.id,
    name: b.name,
    slug: b.slug,
    domain: b._settings?.domain || b.domain || '',
    logo_url: b.logoUrl || '',
  };

  return (
    <AdminLayout>
      <div className="page-head">
        <div className="h1-com-ajuda"><h1>O meu site</h1><PageInfo /></div>
      </div>
      {/* O DesignTab guarda e mantem o seu proprio estado; nao ha nada para
          recarregar aqui. Fica a funcao porque e o contrato do componente. */}
      {/* Negócios ligados: a página que o link abre e qual é o principal. */}
      <PaginaDeEntrada biz={biz} />
      <div data-tour="meu-site"><DesignTab biz={biz} onGuardado={() => dataService.recarregarNegocio?.()} /></div>
    </AdminLayout>
  );
}

const CSS_MS=`
.ms { position: relative; margin: -8px calc(var(--pad-lado) * -1) 0; padding: 0 var(--pad-lado); }
.ms-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; }
.ms-estado { font-size: 14px; color: var(--text-sec); font-weight: 600; }
.ms-estado.por { color: var(--gold-tinta); }
.ms-topo-btns { display: flex; gap: 8px; align-items: center; }
.ms-descartar { background: transparent; border: 0; color: var(--text-sec); font: inherit; font-size: 14.5px; cursor: pointer; padding: 8px; }
.ms-publicar { min-height: 40px; padding: 0 18px; border-radius: 999px; border: 0; background: var(--text); color: var(--surface); font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
.ms-publicar:disabled { opacity: .35; cursor: default; }
.ms-erro { padding: 10px 14px; border-radius: 10px; background: rgba(239,68,68,.1); border: 1px solid rgba(239,68,68,.4); color: var(--error); font-size: 14px; margin-bottom: 10px; }
.ms-palco { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 6px 0 96px; }
.ms-palco > div:first-child { position: relative; }
.ms-tocar { display: inline-flex; align-items: center; gap: 10px; font-size: 14.5px; color: var(--text); font-weight: 600; }
.ms-barra {
  position: fixed; left: 0; right: 0; bottom: 0; padding-bottom: calc(6px + env(safe-area-inset-bottom, 0px)) !important; z-index: 70; transform: translate3d(0,0,0); -webkit-transform: translate3d(0,0,0); will-change: transform;
  display: flex; gap: 2px; padding: 6px 8px; overflow-x: auto; scrollbar-width: none;
  background: var(--surface); border-top: 1px solid var(--border);
}
.ms-barra::-webkit-scrollbar { display: none; }
.ms-barra button { flex: 1 0 64px; min-height: 52px; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 4px; border: 0; border-radius: 10px; background: transparent; color: var(--text-sec); font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer; }
.ms-barra button.on { color: var(--text); background: var(--elevated); }
.ms-veu { position: fixed; inset: 0; z-index: 94; background: transparent; }
.ms-gaveta {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 95; max-height: 46vh; display: flex; flex-direction: column;
  background: var(--bg); border-radius: 18px 18px 0 0; box-shadow: 0 -12px 40px rgba(0,0,0,.25);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.ms-gaveta-topo { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 8px; }
.ms-gaveta-topo b { font-size: 17px; }
.ms-gaveta-topo button { width: 36px; height: 36px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text-sec); font-size: 15px; cursor: pointer; }
.ms-gaveta-corpo { overflow-y: auto; padding: 0 16px 20px; display: flex; flex-direction: column; gap: 14px; }
/* Os temas, como na concorrencia: uma fila que se arrasta, o telemovel por cima a mudar. */
.ms-gaveta .mt-grelha { display: flex; overflow-x: auto; gap: 10px; padding: 4px 2px 6px; scroll-snap-type: x proximity; scrollbar-width: none; }
.ms-gaveta .mt-grelha::-webkit-scrollbar { display: none; }
.ms-gaveta .mt-opcao { flex: 0 0 92px; scroll-snap-align: start; }

/* 22/12/2026: o editor com o mesmo desenho do resto (vidro, amarelo, limpo). */
.ms-topo { padding: 4px 0; }
.ms-estado { display: inline-flex; align-items: center; gap: 8px; }
.ms-estado::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #22C55E; }
.ms-estado.por::before { background: var(--gold); box-shadow: 0 0 0 4px rgba(var(--gold-rgb), .2); }
.ms-publicar { color: #111 !important; border: 1px solid rgba(255,255,255,.55) !important; background: linear-gradient(180deg, color-mix(in srgb, var(--gold) 78%, #fff), var(--gold)) !important; box-shadow: 0 6px 16px rgba(var(--gold-rgb), .3); }
.ms-tocar { padding: 8px 8px 8px 14px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); font-size: 14px; }
@media (max-width: 767px) {
  .ms-barra { left: 16px !important; right: 16px !important; bottom: calc(12px + env(safe-area-inset-bottom, 0px)) !important; padding: 5px !important; border-radius: 30px; border: 1px solid rgba(0,0,0,.07) !important; overflow: visible !important;
    background: linear-gradient(180deg, rgba(255,255,255,.55), rgba(228,228,234,.45)) !important; -webkit-backdrop-filter: blur(20px) saturate(1.7); backdrop-filter: blur(20px) saturate(1.7);
    box-shadow: 0 10px 30px rgba(0,0,0,.12), inset 0 1px 0 rgba(255,255,255,.9); }
  html:not(.theme-light) .ms-barra { background: linear-gradient(180deg, rgba(48,48,54,.6), rgba(22,22,26,.55)) !important; border-color: rgba(255,255,255,.1) !important; }
}
.ms-barra button { flex: 1 1 0 !important; min-height: 52px; border-radius: 24px !important; font-size: 11px !important; transition: background 200ms ease, color 200ms ease; }
.ms-barra button.on { color: #111 !important; background: linear-gradient(180deg, color-mix(in srgb, var(--gold) 78%, #fff), var(--gold)) !important; box-shadow: 0 6px 16px rgba(var(--gold-rgb), .3); }
.ms-gaveta { border-radius: 24px 24px 0 0 !important; max-height: 52vh !important; background: var(--surface) !important; }
.ms-gaveta::before { content: ''; display: block; width: 40px; height: 5px; border-radius: 3px; background: var(--border); margin: 8px auto 0; }
.ms-gaveta-topo { padding: 10px 16px 6px !important; }
.ms-sub { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding: 2px 16px 10px; }
.ms-sub::-webkit-scrollbar { display: none; }
.ms-sub button { flex-shrink: 0; min-height: 36px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--border); background: var(--bg); color: var(--text-sec); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
.ms-sub button.on { color: #111; border-color: transparent; background: linear-gradient(180deg, color-mix(in srgb, var(--gold) 78%, #fff), var(--gold)); }
`
