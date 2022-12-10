import HeroMarketplace from '../../../components/hero/HeroMarketplace';
import MenuCategoriesMarket from '../elements/MenuCategoriesMarket';
import React from 'react';
import SiteFooter from '../../../components/footer/SiteFooter';
import SiteHeader from '../../../components/header/SiteHeader';
import useDocumentTitle from '../../../components/useDocumentTitle';

const Marketplace = (props) => {
  useDocumentTitle(' Marketplace');
  return (
    <div>
      <SiteHeader {...props} />
      <HeroMarketplace />
      <div className="d-flex justify-content-center">
        <MenuCategoriesMarket />
      </div>
      <SiteFooter />
    </div>
  );
};

export default Marketplace;
