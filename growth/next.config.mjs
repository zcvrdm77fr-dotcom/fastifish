// During local development the unchanged site is served by its existing static server.
export default {
  async rewrites(){
    const legacy=process.env.LEGACY_ORIGIN;
    return legacy?{beforeFiles:[],afterFiles:[],fallback:[{source:'/:path*',destination:new URL(legacy).origin+'/:path*'}]}:[];
  }
};
